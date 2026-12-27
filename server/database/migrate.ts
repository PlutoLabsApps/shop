import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { closeDatabase, getDatabase } from './client'

const INITIAL_MIGRATION = '0000_initial.sql'

export function migrateDatabase(): void {
  const database = getDatabase()
  database.$client.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY NOT NULL,
      applied_at integer NOT NULL
    )
  `)
  const applied = database.$client.prepare('SELECT name FROM schema_migrations WHERE name = ?').get(INITIAL_MIGRATION)
  if (applied) return
  const sql = readFileSync(new URL(`../../drizzle/${INITIAL_MIGRATION}`, import.meta.url), 'utf8')
  database.$client.transaction(() => {
    database.$client.exec(sql)
    database.$client.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(INITIAL_MIGRATION, Date.now())
  }).immediate()
}

const entry = process.argv[1] ? resolve(process.argv[1]) : ''
if (entry === fileURLToPath(import.meta.url)) {
  try {
    migrateDatabase()
    console.log(`Applied migration ${INITIAL_MIGRATION}`)
  } finally {
    closeDatabase()
  }
}
