import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import BetterSqlite3 from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import * as schema from './schema'

export type Database = BetterSQLite3Database<typeof schema> & { $client: BetterSqlite3.Database }
export type DbExecutor = Pick<Database, 'select' | 'insert' | 'update' | 'delete'>

let instance: Database | undefined
let instancePath: string | undefined

function createConnection(path: string): Database {
  const absolutePath = resolve(path)
  mkdirSync(dirname(absolutePath), { recursive: true, mode: 0o700 })
  const sqlite = new BetterSqlite3(absolutePath)
  sqlite.pragma('foreign_keys = ON')
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('busy_timeout = 5000')
  sqlite.pragma('synchronous = NORMAL')
  return drizzle(sqlite, { schema })
}

export function getDatabase(): Database {
  const path = process.env.DATABASE_PATH || '.data/plutolabs.sqlite'
  if (instance && instancePath !== path) {
    instance.$client.close()
    instance = undefined
  }
  if (!instance) {
    instance = createConnection(path)
    instancePath = path
  }
  return instance
}

export function transaction<T>(fn: (tx: DbExecutor) => T): T {
  return getDatabase().transaction((tx) => fn(tx), { behavior: 'immediate' })
}

export function closeDatabase(): void {
  if (instance) instance.$client.close()
  instance = undefined
  instancePath = undefined
}
