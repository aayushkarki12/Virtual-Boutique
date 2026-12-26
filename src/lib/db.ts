import 'server-only'
import pg from 'pg'

const store = globalThis as unknown as { boutiquePool?: pg.Pool }

function pool() {
  if (!store.boutiquePool) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set. See .env.example.')
    store.boutiquePool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 })
  }
  return store.boutiquePool
}

export type Db = { query: (text: string, params?: unknown[]) => Promise<pg.QueryResult> }

export const db: Db = { query: (text, params) => pool().query(text, params) }

export async function transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
  const client = await pool().connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}
