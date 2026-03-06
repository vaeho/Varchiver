// Asset CRUD operations
// E2-S2.1: Import and asset management

import { and, eq } from 'drizzle-orm'
import { getDatabase, getSqlite } from './index'
import { assets } from './schema'
import { randomUUID } from 'crypto'
import type { MediaMetadata } from '../../shared/types'
import { getClip } from './clips'

export type AssetRow = typeof assets.$inferSelect

export interface CreateAssetInput {
  tripId: string
  name?: string | null
  sourcePath: string
  storageMode: 'reference' | 'managed_copy'
  managedPath?: string
  originType?: 'source' | 'clip' | 'compilation'
  kind?: 'raw' | 'highlight'
  metadata?: MediaMetadata
}

export function createAsset(input: CreateAssetInput): AssetRow {
  const db = getDatabase()
  const existing = db
    .select()
    .from(assets)
    .where(
      and(
        eq(assets.tripId, input.tripId),
        eq(assets.sourcePath, input.sourcePath),
        eq(assets.originType, 'source')
      )
    )
    .get()
  if (existing) return existing

  const id = randomUUID()
  const now = new Date().toISOString()

  db.insert(assets)
    .values({
      id,
      tripId: input.tripId,
      name: input.name || null,
      originType: input.originType || 'source',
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

export function getAssetByClipId(clipId: string): AssetRow | undefined {
  const db = getDatabase()
  return db.select().from(assets).where(eq(assets.clipId, clipId)).get()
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
  const sqlite = getSqlite()
  const asset = getAsset(id)
  if (!asset) return

  if (asset.originType === 'source') {
    db.delete(assets).where(eq(assets.sourceAssetId, id)).run()
  }

  db.delete(assets).where(eq(assets.id, id)).run()

  if (asset.clipId) {
    sqlite.prepare('DELETE FROM clips WHERE id = ?').run(asset.clipId)
  }
}

export function updateAssetStatus(
  id: string,
  status: 'ready' | 'missing' | 'processing' | 'error'
): void {
  const db = getDatabase()
  db.update(assets).set({ status }).where(eq(assets.id, id)).run()
  db.update(assets).set({ status }).where(eq(assets.sourceAssetId, id)).run()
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
  const asset = getAsset(id)
  if (!asset) return undefined

  db.update(assets)
    .set({ sourcePath: newSourcePath, status: 'ready' })
    .where(eq(assets.id, id))
    .run()

  if (asset.originType === 'source') {
    db.update(assets)
      .set({ sourcePath: newSourcePath, status: 'ready' })
      .where(eq(assets.sourceAssetId, id))
      .run()
  }

  return db.select().from(assets).where(eq(assets.id, id)).get()
}

export function syncDerivedAssetForClip(clipId: string): AssetRow {
  const db = getDatabase()
  const clip = getClip(clipId)
  if (!clip) {
    throw new Error('Clip not found')
  }

  const sourceAsset = getAsset(clip.assetId)
  if (!sourceAsset) {
    throw new Error('Source asset not found')
  }

  const existing = getAssetByClipId(clipId)
  const durationMs = Math.max(0, clip.endMs - clip.startMs)

  const values: Omit<AssetRow, 'id'> = {
    tripId: sourceAsset.tripId,
    name: existing?.name || null,
    originType: 'clip',
    kind: 'highlight',
    sourceAssetId: sourceAsset.id,
    clipId: clip.id,
    storageMode: sourceAsset.storageMode,
    sourcePath: sourceAsset.sourcePath,
    managedPath: sourceAsset.managedPath,
    durationMs,
    width: sourceAsset.width,
    height: sourceAsset.height,
    fps: sourceAsset.fps,
    codec: sourceAsset.codec,
    audioCodec: sourceAsset.audioCodec,
    bitrate: sourceAsset.bitrate,
    fileSize: sourceAsset.fileSize,
    capturedAt: sourceAsset.capturedAt,
    importedAt: existing?.importedAt || new Date().toISOString(),
    status: sourceAsset.status,
    thumbnailPath: sourceAsset.thumbnailPath,
    proxyPath: sourceAsset.proxyPath,
    proxyStatus: sourceAsset.proxyStatus,
    startMs: clip.startMs,
    endMs: clip.endMs,
    audioMode: clip.audioMode,
    cropRegion: clip.cropRegion,
    zoomPreset: clip.zoomPreset,
    markedForExport: existing?.markedForExport || false,
    markedForUpload: existing?.markedForUpload || false,
  }

  if (existing) {
    db.update(assets).set(values).where(eq(assets.id, existing.id)).run()
    return db.select().from(assets).where(eq(assets.id, existing.id)).get()!
  }

  const id = randomUUID()
  db.insert(assets)
    .values({
      id,
      ...values,
    })
    .run()

  return db.select().from(assets).where(eq(assets.id, id)).get()!
}
