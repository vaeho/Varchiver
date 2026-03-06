// Asset CRUD operations
// E2-S2.1: Import and asset management

import { and, eq } from 'drizzle-orm'
import { getDatabase, getSqlite } from './index'
import { assets } from './schema'
import { randomUUID } from 'crypto'
import type { MediaMetadata } from '../../shared/types'
import { getClip } from './clips'
import {
  cleanupAssetArtifacts,
  cleanupAssetArtifactsById,
  cleanupExportsForSources,
} from '../cleanup/generated-artifacts'

export type AssetRow = typeof assets.$inferSelect

export interface AssetUploadState {
  uploadedToYoutube: boolean
  youtubeVideoId: string | null
  youtubePlaylistId: string | null
}

export interface AssetView extends AssetRow, AssetUploadState {}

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

function getUploadStatesForAssetIds(assetIds: string[]): Map<string, AssetUploadState> {
  const normalizedIds = Array.from(new Set(assetIds))
  const stateByAssetId = new Map<string, AssetUploadState>()

  for (const assetId of normalizedIds) {
    stateByAssetId.set(assetId, {
      uploadedToYoutube: false,
      youtubeVideoId: null,
      youtubePlaylistId: null,
    })
  }

  if (normalizedIds.length === 0) {
    return stateByAssetId
  }

  const sqlite = getSqlite()
  const placeholders = normalizedIds.map(() => '?').join(', ')
  const rows = sqlite.prepare(`
    SELECT
      exports.source_id AS assetId,
      upload_jobs.youtube_video_id AS youtubeVideoId,
      upload_jobs.youtube_playlist_id AS youtubePlaylistId
    FROM upload_jobs
    INNER JOIN exports ON exports.id = upload_jobs.export_id
    WHERE
      upload_jobs.provider = 'youtube' AND
      upload_jobs.status = 'success' AND
      exports.source_type = 'asset' AND
      exports.source_id IN (${placeholders}) AND
      upload_jobs.id = (
        SELECT upload_jobs_inner.id
        FROM upload_jobs AS upload_jobs_inner
        INNER JOIN exports AS exports_inner ON exports_inner.id = upload_jobs_inner.export_id
        WHERE
          upload_jobs_inner.provider = 'youtube' AND
          upload_jobs_inner.status = 'success' AND
          exports_inner.source_type = 'asset' AND
          exports_inner.source_id = exports.source_id
        ORDER BY upload_jobs_inner.created_at DESC, upload_jobs_inner.id DESC
        LIMIT 1
      )
  `).all(...normalizedIds) as {
    assetId: string
    youtubeVideoId: string | null
    youtubePlaylistId: string | null
  }[]

  for (const row of rows) {
    stateByAssetId.set(row.assetId, {
      uploadedToYoutube: Boolean(row.youtubeVideoId),
      youtubeVideoId: row.youtubeVideoId ?? null,
      youtubePlaylistId: row.youtubePlaylistId ?? null,
    })
  }

  return stateByAssetId
}

function applyUploadStates(assetRows: AssetRow[]): AssetView[] {
  const uploadStates = getUploadStatesForAssetIds(assetRows.map((asset) => asset.id))
  return assetRows.map((asset) => ({
    ...asset,
    ...(uploadStates.get(asset.id) ?? {
      uploadedToYoutube: false,
      youtubeVideoId: null,
      youtubePlaylistId: null,
    }),
  }))
}

export function listAssetViewsByTrip(tripId: string): AssetView[] {
  return applyUploadStates(listAssetsByTrip(tripId))
}

export function getAssetView(id: string): AssetView | undefined {
  const asset = getAsset(id)
  if (!asset) return undefined
  return applyUploadStates([asset])[0]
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

  const relatedAssets = asset.originType === 'source'
    ? db.select().from(assets).where(eq(assets.sourceAssetId, id)).all()
    : []
  const assetsToRemove = [asset, ...relatedAssets]
  const assetIds = assetsToRemove.map((entry) => entry.id)
  const clipIds = assetsToRemove
    .map((entry) => entry.clipId)
    .filter((clipId): clipId is string => Boolean(clipId))

  cleanupAssetArtifacts(assetsToRemove)
  cleanupAssetArtifactsById(assetIds)
  cleanupExportsForSources([
    ...assetIds.map((assetId) => ({ sourceType: 'asset', sourceId: assetId })),
    ...clipIds.map((clipId) => ({ sourceType: 'clip', sourceId: clipId })),
  ])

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
