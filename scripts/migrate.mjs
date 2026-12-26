// Creates the database if needed, then applies new files from db/migrations in order.
import fs from 'node:fs'
import path from 'node:path'
import { connect, databaseUrl, inTransaction, root } from './db.mjs'

async function open() {
  try {
    return await connect()
  } catch (err) {
    if (err.code !== '3D000') throw err // 3D000: database does not exist
    const url = new URL(databaseUrl)
    const name = decodeURIComponent(url.pathname.slice(1))
    url.pathname = '/postgres'
    const admin = await connect(url.toString())
    await admin.query(`CREATE DATABASE "${name.replaceAll('"', '""')}"`)
    await admin.end()
    console.log(`Created database ${name}`)
    return connect()
  }
}

const client = await open()
try {
  await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())')
  const done = new Set((await client.query('SELECT name FROM schema_migrations')).rows.map(r => r.name))
  const dir = path.join(root, 'db', 'migrations')
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.sql') && !done.has(f)).sort()) {
    await inTransaction(client, async () => {
      await client.query(fs.readFileSync(path.join(dir, file), 'utf8'))
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file])
    })
    console.log(`Applied ${file}`)
  }
  console.log('Database is up to date.')
} finally {
  await client.end()
}
