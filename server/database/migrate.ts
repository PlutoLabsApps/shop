import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { closeDatabase, getDatabase } from './client'

function migrationFiles(): string[] {
  return readdirSync(new URL('../../drizzle/', import.meta.url), { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^\d{4}_.+\.sql$/.test(entry.name))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right))
}

export function migrateDatabase(): void {
  const database = getDatabase()
  database.$client.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY NOT NULL,
      applied_at integer NOT NULL
    )
  `)
  for (const name of migrationFiles()) {
    const applied = database.$client.prepare('SELECT name FROM schema_migrations WHERE name = ?').get(name)
    if (applied) continue
    const sql = readFileSync(new URL(`../../drizzle/${name}`, import.meta.url), 'utf8')
    database.$client.transaction(() => {
      database.$client.exec(sql)
      database.$client.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(name, Date.now())
    }).immediate()
  }
}

const entry = process.argv[1] ? resolve(process.argv[1]) : ''
if (entry === fileURLToPath(import.meta.url)) {
  try {
    migrateDatabase()
    console.log('Database migrations are up to date')
  } finally {
    closeDatabase()
  }
}
