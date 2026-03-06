// Sequence CRUD and item management
// E3-S3.2: Sequencing and merge export

import { eq, asc } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { getDatabase } from './index'
import { sequences, sequenceItems } from './schema'
import { createAsset, deleteAsset, getAsset, getAssetByClipId, updateAsset, type AssetRow } from './assets'

export type SequenceRow = typeof sequences.$inferSelect
export type SequenceItemRow = typeof sequenceItems.$inferSelect

function getSequenceAssetOrFallback(item: SequenceItemRow): AssetRow | undefined {
  if (item.assetId) {
    return getAsset(item.assetId)
  }
  if (item.clipId) {
    return getAssetByClipId(item.clipId)
  }
  return undefined
}

function sequenceContainsAsset(
  sequenceId: string,
  targetAssetId: string,
  visitedSequenceIds = new Set<string>()
): boolean {
  if (visitedSequenceIds.has(sequenceId)) return false
  visitedSequenceIds.add(sequenceId)

  for (const item of getSequenceItems(sequenceId)) {
    const itemAsset = getSequenceAssetOrFallback(item)
    if (!itemAsset) continue
    if (itemAsset.id === targetAssetId) return true

    if (itemAsset.originType === 'compilation') {
      const nestedSequence = getSequenceByAssetId(itemAsset.id)
      if (nestedSequence && sequenceContainsAsset(nestedSequence.id, targetAssetId, visitedSequenceIds)) {
        return true
      }
    }
  }

  return false
}

function assertCanAddAssetToSequence(sequenceId: string, assetId: string): void {
  const sequence = getSequence(sequenceId)
  const asset = getAsset(assetId)

  if (!sequence || !sequence.assetId || !asset) {
    throw new Error('Compilation not found')
  }

  if (sequence.assetId === asset.id) {
    throw new Error('A compilation cannot include itself')
  }

  if (asset.originType !== 'compilation') return

  const nestedSequence = getSequenceByAssetId(asset.id)
  if (!nestedSequence) return

  if (sequenceContainsAsset(nestedSequence.id, sequence.assetId)) {
    throw new Error('This would create a nested compilation loop')
  }
}

export function createSequence(tripId: string, name: string): SequenceRow {
  const db = getDatabase()
  const sequenceId = randomUUID()
  const compilationAsset = createAsset({
    tripId,
    name,
    sourcePath: `compilation://${tripId}/${sequenceId}`,
    storageMode: 'reference',
    originType: 'compilation',
    kind: 'highlight',
  })

  db.insert(sequences)
    .values({ id: sequenceId, tripId, assetId: compilationAsset.id, name })
    .run()

  const created = db.select().from(sequences).where(eq(sequences.id, sequenceId)).get()!
  syncCompilationAsset(created.id)
  return created
}

export function listSequencesByTrip(tripId: string): SequenceRow[] {
  const db = getDatabase()
  return db.select().from(sequences).where(eq(sequences.tripId, tripId)).all()
}

export function getSequence(id: string): SequenceRow | undefined {
  const db = getDatabase()
  return db.select().from(sequences).where(eq(sequences.id, id)).get()
}

export function getSequenceByAssetId(assetId: string): SequenceRow | undefined {
  const db = getDatabase()
  return db.select().from(sequences).where(eq(sequences.assetId, assetId)).get()
}

export function updateSequence(id: string, name: string): SequenceRow | undefined {
  const db = getDatabase()
  db.update(sequences).set({ name }).where(eq(sequences.id, id)).run()
  syncCompilationAsset(id)
  return db.select().from(sequences).where(eq(sequences.id, id)).get()
}

export function deleteSequence(id: string): void {
  const db = getDatabase()
  const sequence = getSequence(id)
  if (!sequence) return

  if (sequence.assetId) {
    deleteAsset(sequence.assetId)
    return
  }

  db.delete(sequences).where(eq(sequences.id, id)).run()
}

export function getSequenceItems(sequenceId: string): SequenceItemRow[] {
  const db = getDatabase()
  return db
    .select()
    .from(sequenceItems)
    .where(eq(sequenceItems.sequenceId, sequenceId))
    .orderBy(asc(sequenceItems.orderIndex))
    .all()
}

export function addAssetToSequence(sequenceId: string, assetId: string): SequenceItemRow {
  const db = getDatabase()
  assertCanAddAssetToSequence(sequenceId, assetId)

  const asset = getAsset(assetId)
  if (!asset) {
    throw new Error('Asset not found')
  }

  const existing = getSequenceItems(sequenceId)
  const nextIndex = existing.length > 0 ? existing[existing.length - 1].orderIndex + 1 : 0
  const itemId = randomUUID()

  db.insert(sequenceItems)
    .values({
      id: itemId,
      sequenceId,
      assetId,
      clipId: asset.clipId,
      orderIndex: nextIndex,
    })
    .run()

  syncCompilationAsset(sequenceId)
  return db.select().from(sequenceItems).where(eq(sequenceItems.id, itemId)).get()!
}

export function addClipToSequence(sequenceId: string, clipId: string): SequenceItemRow {
  const asset = getAssetByClipId(clipId)
  if (!asset) {
    throw new Error('Clip asset not found')
  }
  return addAssetToSequence(sequenceId, asset.id)
}

export function removeSequenceItem(itemId: string): void {
  const db = getDatabase()
  const item = db.select().from(sequenceItems).where(eq(sequenceItems.id, itemId)).get()
  db.delete(sequenceItems).where(eq(sequenceItems.id, itemId)).run()
  if (item) {
    syncCompilationAsset(item.sequenceId)
  }
}

export function reorderSequenceItems(sequenceId: string, itemIds: string[]): void {
  const db = getDatabase()

  for (let index = 0; index < itemIds.length; index += 1) {
    db.update(sequenceItems)
      .set({ orderIndex: index })
      .where(eq(sequenceItems.id, itemIds[index]))
      .run()
  }

  syncCompilationAsset(sequenceId)
}

export function syncCompilationAsset(sequenceId: string): void {
  const sequence = getSequence(sequenceId)
  if (!sequence?.assetId) return

  const items = getSequenceItems(sequenceId)
  const itemAssets = items
    .map((item) => getSequenceAssetOrFallback(item))
    .filter((asset): asset is AssetRow => Boolean(asset))

  const firstAsset = itemAssets[0] ?? null
  const totalDuration = itemAssets.reduce((sum, asset) => sum + Math.max(0, asset.durationMs || 0), 0)
  const linkedAsset = getAsset(sequence.assetId)

  updateAsset(sequence.assetId, {
    name: sequence.name,
    originType: 'compilation',
    kind: linkedAsset?.kind || 'highlight',
    sourcePath: linkedAsset?.sourcePath || `compilation://${sequence.tripId}/${sequence.id}`,
    storageMode: 'reference',
    sourceAssetId: null,
    clipId: null,
    managedPath: null,
    durationMs: totalDuration,
    width: firstAsset?.width || 0,
    height: firstAsset?.height || 0,
    fps: firstAsset?.fps || 0,
    codec: firstAsset?.codec || 'unknown',
    audioCodec: firstAsset?.audioCodec || null,
    bitrate: firstAsset?.bitrate || 0,
    fileSize: 0,
    capturedAt: firstAsset?.capturedAt || null,
    status: 'ready',
    thumbnailPath: firstAsset?.thumbnailPath || null,
    proxyPath: null,
    proxyStatus: 'none',
    startMs: null,
    endMs: null,
    audioMode: 'inherit',
    cropRegion: null,
    zoomPreset: null,
    markedForExport: linkedAsset?.markedForExport || false,
    markedForUpload: linkedAsset?.markedForUpload || false,
  })
}
