// SQLite database connection and Drizzle ORM setup
// E1-S1.0-T07

import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { eq } from 'drizzle-orm'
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

export function getSqlite(): Database.Database {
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

/**
 * Recover stale jobs after app restart.
 * Any exports/upload jobs left in 'running' state are marked 'failed'
 * so they can be retried by the user.
 */
export function recoverStaleJobs(): void {
  const db = getDatabase()

  // Reset stale exports stuck in 'running'
  const staleExports = db
    .update(schema.exports_)
    .set({ status: 'failed', errorMessage: 'Interrupted by app restart' })
    .where(eq(schema.exports_.status, 'running'))
    .run()
  if (staleExports.changes > 0) {
    console.log(`[DB] Recovered ${staleExports.changes} stale export(s)`)
  }

  // Reset stale upload jobs stuck in 'running'
  const staleUploads = db
    .update(schema.uploadJobs)
    .set({ status: 'failed', errorMessage: 'Interrupted by app restart' })
    .where(eq(schema.uploadJobs.status, 'running'))
    .run()
  if (staleUploads.changes > 0) {
    console.log(`[DB] Recovered ${staleUploads.changes} stale upload job(s)`)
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
