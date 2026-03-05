// Asset CRUD operations
// E2-S2.1: Import and asset management

import { eq, and } from 'drizzle-orm'
import { getDatabase } from './index'
import { assets } from './schema'
import { randomUUID } from 'crypto'
import type { MediaMetadata } from '../../shared/types'

export type AssetRow = typeof assets.$inferSelect

export interface CreateAssetInput {
  tripId: string
  sourcePath: string
  storageMode: 'reference' | 'managed_copy'
  managedPath?: string
  kind?: 'raw' | 'highlight'
  metadata?: MediaMetadata
}

export function createAsset(input: CreateAssetInput): AssetRow {
  const db = getDatabase()
  const existing = db
    .select()
    .from(assets)
    .where(and(eq(assets.tripId, input.tripId), eq(assets.sourcePath, input.sourcePath)))
    .get()
  if (existing) return existing

  const id = randomUUID()
  const now = new Date().toISOString()

  db.insert(assets)
    .values({
      id,
      tripId: input.tripId,
      sourcePath: input.sourcePath,
      storageMode: input.storageMode,
      managedPath: input.managedPath || null,
      kind: input.kind || 'raw',
      durationMs: input.metadata?.duration || 0,
      width: input.metadata?.width || 0,
      height: input.metadata?.height || 0,
      fps: input.metadata?.fps || 0,
      codec: input.metadata?.codec || 'unknown',
      audioCodec: input.metadata?.audioCodec || null,
      bitrate: input.metadata?.bitrate || 0,
      fileSize: input.metadata?.fileSize || 0,
      capturedAt: input.metadata?.creationTime || null,
      importedAt: now,
      status: 'ready',
    })
    .run()

  return db.select().from(assets).where(eq(assets.id, id)).get()!
}

export function listAssetsByTrip(tripId: string): AssetRow[] {
  const db = getDatabase()
  return db.select().from(assets).where(eq(assets.tripId, tripId)).all()
}

export function getAsset(id: string): AssetRow | undefined {
  const db = getDatabase()
  return db.select().from(assets).where(eq(assets.id, id)).get()
}

export function updateAsset(
  id: string,
  values: Partial<Omit<AssetRow, 'id' | 'tripId' | 'importedAt'>>
): AssetRow | undefined {
  const db = getDatabase()
  const update: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(values)) {
    if (v !== undefined) update[k] = v
  }
  if (Object.keys(update).length > 0) {
    db.update(assets).set(update).where(eq(assets.id, id)).run()
  }
  return db.select().from(assets).where(eq(assets.id, id)).get()
}

export function deleteAsset(id: string): void {
  const db = getDatabase()
  db.delete(assets).where(eq(assets.id, id)).run()
}

export function updateAssetStatus(
  id: string,
  status: 'ready' | 'missing' | 'processing' | 'error'
): void {
  const db = getDatabase()
  db.update(assets).set({ status }).where(eq(assets.id, id)).run()
}

export function updateProxyStatus(
  id: string,
  proxyStatus: 'none' | 'generating' | 'ready' | 'error',
  proxyPath?: string | null
): void {
  const db = getDatabase()
  const values: Record<string, unknown> = { proxyStatus }
  if (proxyPath !== undefined) values.proxyPath = proxyPath
  db.update(assets).set(values).where(eq(assets.id, id)).run()
}

export function relinkAsset(id: string, newSourcePath: string): AssetRow | undefined {
  const db = getDatabase()
  db.update(assets)
    .set({ sourcePath: newSourcePath, status: 'ready' })
    .where(eq(assets.id, id))
    .run()
  return db.select().from(assets).where(eq(assets.id, id)).get()
}
