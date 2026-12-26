import nextEnv from '@next/env'
import pg from 'pg'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
nextEnv.loadEnvConfig(root, true, { info() {}, error: console.error })

export const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.')
  process.exit(1)
}

export async function connect(url = databaseUrl) {
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  return client
}

export async function inTransaction(client, fn) {
  await client.query('BEGIN')
  try {
    await fn()
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  }
}
