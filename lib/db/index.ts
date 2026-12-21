import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

type BriefReadyDb = NodePgDatabase<typeof schema>

const globalForDb = globalThis as unknown as {
  briefReadyPool?: Pool
  briefReadyDb?: BriefReadyDb
}

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL)
}

export function getDb(): BriefReadyDb | null {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) return null

  if (!globalForDb.briefReadyDb) {
    const pool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
    })
    // Idle connections can drop server-side; without a listener that crashes the process.
    pool.on('error', (error) => {
      console.error('[briefready] idle database connection error', error)
    })
    globalForDb.briefReadyPool = pool
    globalForDb.briefReadyDb = drizzle(pool, { schema })
  }

  return globalForDb.briefReadyDb
}
