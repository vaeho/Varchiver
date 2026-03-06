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
import { createAsset, syncDerivedAssetForClip } from './assets'
import { addAssetToSequence, getSequenceItems, syncCompilationAsset } from './sequences'
import { sweepGeneratedArtifacts } from '../cleanup/generated-artifacts'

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

  repairDuplicateAssetsAndEnforceUniqueness()
  backfillDerivedClipAssets()
  backfillCompilationAssets()
  backfillSequenceItemAssets()
  sweepAndLogGeneratedArtifacts()

  // Ensure settings row exists
  ensureDefaultSettings()

  return _db
}

function sweepAndLogGeneratedArtifacts(): void {
  const removed = sweepGeneratedArtifacts()
  const totalRemoved = removed.thumbnails + removed.proxies + removed.exports
  if (totalRemoved > 0) {
    console.log(`[DB] Cleaned generated artifacts: ${removed.thumbnails} thumbnails, ${removed.proxies} proxies, ${removed.exports} exports`)
  }
}

function hasColumn(tableName: string, columnName: string): boolean {
  const sqlite = getSqlite()
  const columns = sqlite.prepare(`PRAGMA table_info(${tableName})`).all() as { name: string }[]
  return columns.some((column) => column.name === columnName)
}

function repairDuplicateAssetsAndEnforceUniqueness(): void {
  const sqlite = getSqlite()

  const duplicateGroups = sqlite
    .prepare(
      `
      SELECT trip_id AS tripId, source_path AS sourcePath, COUNT(*) AS count
      FROM assets
      WHERE origin_type = 'source'
      GROUP BY trip_id, source_path
      HAVING COUNT(*) > 1
      `
    )
    .all() as { tripId: string; sourcePath: string; count: number }[]

  if (duplicateGroups.length > 0) {
    const repair = sqlite.transaction((groups: { tripId: string; sourcePath: string }[]) => {
      for (const group of groups) {
        const rows = sqlite
          .prepare(
            `
            SELECT id
            FROM assets
            WHERE trip_id = ? AND source_path = ?
            ORDER BY imported_at ASC, id ASC
            `
          )
          .all(group.tripId, group.sourcePath) as { id: string }[]

        const ids = rows.map((row) => row.id)

        if (ids.length <= 1) continue
        const keepId = ids[0]
        const removeIds = ids.slice(1)
        const placeholders = removeIds.map(() => '?').join(', ')

        sqlite
          .prepare(`UPDATE clips SET asset_id = ? WHERE asset_id IN (${placeholders})`)
          .run(keepId, ...removeIds)

        sqlite
          .prepare(
            `UPDATE exports SET source_id = ? WHERE source_type = 'asset' AND source_id IN (${placeholders})`
          )
          .run(keepId, ...removeIds)

        sqlite
          .prepare(`DELETE FROM assets WHERE id IN (${placeholders})`)
          .run(...removeIds)
      }
    })

    repair(duplicateGroups)
    console.log(`[DB] Repaired ${duplicateGroups.length} duplicate asset source group(s)`)
  }

  sqlite.exec('DROP INDEX IF EXISTS idx_assets_trip_source_unique')
  sqlite.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_assets_trip_source_unique ON assets (trip_id, source_path) WHERE origin_type = 'source'"
  )
}

function backfillDerivedClipAssets(): void {
  const sqlite = getSqlite()
  const clipIds = sqlite
    .prepare(
      `
      SELECT clips.id AS clipId
      FROM clips
      LEFT JOIN assets ON assets.clip_id = clips.id
      WHERE assets.id IS NULL
      `
    )
    .all() as { clipId: string }[]

  for (const { clipId } of clipIds) {
    try {
      syncDerivedAssetForClip(clipId)
    } catch (err) {
      console.error(`[DB] Failed to backfill derived asset for clip ${clipId}:`, err)
    }
  }

  if (clipIds.length > 0) {
    console.log(`[DB] Backfilled ${clipIds.length} derived clip asset(s)`)
  }
}

function backfillCompilationAssets(): void {
  if (!hasColumn('sequences', 'asset_id')) {
    return
  }

  const sqlite = getSqlite()
  const rows = sqlite
    .prepare(
      `
      SELECT sequences.id AS sequenceId, sequences.trip_id AS tripId, sequences.name AS name, sequences.asset_id AS assetId
      FROM sequences
      LEFT JOIN assets ON assets.id = sequences.asset_id
      WHERE sequences.asset_id IS NULL OR assets.id IS NULL
      `
    )
    .all() as { sequenceId: string; tripId: string; name: string; assetId: string | null }[]

  for (const row of rows) {
    try {
      const asset = createAsset({
        tripId: row.tripId,
        name: row.name,
        sourcePath: `compilation://${row.tripId}/${row.sequenceId}`,
        storageMode: 'reference',
        originType: 'compilation',
        kind: 'highlight',
      })

      sqlite
        .prepare('UPDATE sequences SET asset_id = ? WHERE id = ?')
        .run(asset.id, row.sequenceId)

      syncCompilationAsset(row.sequenceId)
    } catch (err) {
      console.error(`[DB] Failed to backfill compilation asset for sequence ${row.sequenceId}:`, err)
    }
  }

  if (rows.length > 0) {
    console.log(`[DB] Backfilled ${rows.length} compilation asset(s)`)
  }
}

function backfillSequenceItemAssets(): void {
  if (!hasColumn('sequence_items', 'asset_id')) {
    return
  }

  const sqlite = getSqlite()
  const rows = sqlite
    .prepare(
      `
      SELECT id AS itemId, sequence_id AS sequenceId, clip_id AS clipId
      FROM sequence_items
      WHERE asset_id IS NULL AND clip_id IS NOT NULL
      `
    )
    .all() as { itemId: string; sequenceId: string; clipId: string }[]

  for (const row of rows) {
    try {
      syncDerivedAssetForClip(row.clipId)
      const asset = sqlite
        .prepare('SELECT id FROM assets WHERE clip_id = ? LIMIT 1')
        .get(row.clipId) as { id: string } | undefined

      if (!asset) continue

      sqlite
        .prepare('UPDATE sequence_items SET asset_id = ? WHERE id = ?')
        .run(asset.id, row.itemId)

      syncCompilationAsset(row.sequenceId)
    } catch (err) {
      console.error(`[DB] Failed to backfill sequence item asset for item ${row.itemId}:`, err)
    }
  }

  if (rows.length > 0) {
    console.log(`[DB] Backfilled ${rows.length} compilation item asset reference(s)`)
  }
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
