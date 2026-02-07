// SQLite database connection and Drizzle ORM setup
// E1-S1.0-T07

import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { join } from 'path'
import { app } from 'electron'
import { getDbPath } from '../paths'
import * as schema from './schema'

let _db: ReturnType<typeof drizzle> | null = null
let _sqlite: Database.Database | null = null

export function getDatabase() {
  if (!_db) {
    throw new Error('Database not initialized. Call initDatabase() first.')
  }
  return _db
}

export function getSqlite() {
  if (!_sqlite) {
    throw new Error('SQLite not initialized. Call initDatabase() first.')
  }
  return _sqlite
}

export function initDatabase(): ReturnType<typeof drizzle> {
  const dbPath = getDbPath()
  console.log(`[DB] Opening database at: ${dbPath}`)

  _sqlite = new Database(dbPath)

  // Enable WAL mode for better concurrent read/write performance
  _sqlite.pragma('journal_mode = WAL')
  // Enable foreign keys
  _sqlite.pragma('foreign_keys = ON')

  _db = drizzle(_sqlite, { schema })

  // Run migrations
  const migrationsPath = app.isPackaged
    ? join(process.resourcesPath, 'resources', 'migrations')
    : join(app.getAppPath(), 'drizzle')

  try {
    migrate(_db, { migrationsFolder: migrationsPath })
    console.log('[DB] Migrations completed successfully')
  } catch (err) {
    console.error('[DB] Migration error:', err)
    throw err
  }

  // Ensure settings row exists
  ensureDefaultSettings()

  return _db
}

function ensureDefaultSettings(): void {
  const db = getDatabase()
  const existing = db.select().from(schema.settings).get()
  if (!existing) {
    db.insert(schema.settings).values({ id: 1 }).run()
    console.log('[DB] Created default settings row')
  }
}

export function closeDatabase(): void {
  if (_sqlite) {
    _sqlite.close()
    _sqlite = null
    _db = null
    console.log('[DB] Database closed')
  }
}
