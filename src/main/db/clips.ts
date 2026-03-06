// Clip CRUD operations - non-destructive edit references
// E3-S3.1: Core editing (trim and clip extraction)

import { eq } from 'drizzle-orm'
import { getDatabase, getSqlite } from './index'
import { clips } from './schema'
import { randomUUID } from 'crypto'

export type ClipRow = typeof clips.$inferSelect

export interface CreateClipInput {
  assetId: string
  startMs: number
  endMs: number
  audioMode?: 'inherit' | 'mute' | 'custom'
  audioMuteRanges?: string | null
  cropRegion?: string | null
  zoomPreset?: string | null
}

export function createClip(input: CreateClipInput): ClipRow {
  const db = getDatabase()
  const id = randomUUID()

  db.insert(clips)
    .values({
      id,
      assetId: input.assetId,
      startMs: input.startMs,
      endMs: input.endMs,
      audioMode: input.audioMode || 'inherit',
      audioMuteRanges: input.audioMuteRanges || null,
      cropRegion: input.cropRegion || null,
      zoomPreset: input.zoomPreset || null,
    })
    .run()

  return db.select().from(clips).where(eq(clips.id, id)).get()!
}

export function listClipsByAsset(assetId: string): ClipRow[] {
  const db = getDatabase()
  return db.select().from(clips).where(eq(clips.assetId, assetId)).all()
}

export function getClip(id: string): ClipRow | undefined {
  const db = getDatabase()
  return db.select().from(clips).where(eq(clips.id, id)).get()
}

export function updateClip(
  id: string,
  values: Partial<Omit<ClipRow, 'id' | 'assetId' | 'createdAt'>>
): ClipRow | undefined {
  const db = getDatabase()
  const update: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(values)) {
    if (v !== undefined) update[k] = v
  }
  if (Object.keys(update).length > 0) {
    db.update(clips).set(update).where(eq(clips.id, id)).run()
  }
  return db.select().from(clips).where(eq(clips.id, id)).get()
}

export function deleteClip(id: string): void {
  const db = getDatabase()
  getSqlite().prepare('DELETE FROM assets WHERE clip_id = ?').run(id)
  db.delete(clips).where(eq(clips.id, id)).run()
}

/**
 * Trim: create a clip with custom start/end from an asset.
 */
export function trimAsset(assetId: string, startMs: number, endMs: number): ClipRow {
  return createClip({ assetId, startMs, endMs })
}

/**
 * Extract: create a clip for a specific region (same as trim, just semantic alias).
 */
export function extractClip(assetId: string, startMs: number, endMs: number): ClipRow {
  return createClip({ assetId, startMs, endMs })
}
