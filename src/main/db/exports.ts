// Export record CRUD operations
// E4-S4.1: Export job tracking

import { eq } from 'drizzle-orm'
import { getDatabase } from './index'
import { exports_ } from './schema'
import { randomUUID } from 'crypto'
import { getOutputExists } from '../cleanup/generated-artifacts'

export type ExportRow = typeof exports_.$inferSelect
export interface ExportView extends ExportRow {
  outputExists: boolean
}

export interface CreateExportInput {
  id?: string
  tripId: string
  sourceType: 'clip' | 'asset' | 'sequence'
  sourceId: string
  presetId: 'high' | 'balanced' | 'smaller' | 'advanced_custom' | 'source_original'
  resolution?: string
  videoCodec?: string
  audioCodec?: string
  bitrateKbps?: number
  fps?: number
}

export function createExport(input: CreateExportInput): ExportRow {
  const db = getDatabase()
  const id = input.id || randomUUID()

  db.insert(exports_)
    .values({
      id,
      tripId: input.tripId,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      presetId: input.presetId,
      resolution: input.resolution || null,
      videoCodec: input.videoCodec || null,
      audioCodec: input.audioCodec || null,
      bitrateKbps: input.bitrateKbps || null,
      fps: input.fps || null,
      status: 'queued',
    })
    .run()

  return db.select().from(exports_).where(eq(exports_.id, id)).get()!
}

export function listExportsByTrip(tripId: string): ExportView[] {
  const db = getDatabase()
  return db.select().from(exports_).where(eq(exports_.tripId, tripId)).all().map((record) => ({
    ...record,
    outputExists: getOutputExists(record.outputPath),
  }))
}

export function getExport(id: string): ExportRow | undefined {
  const db = getDatabase()
  return db.select().from(exports_).where(eq(exports_.id, id)).get()
}

export function updateExportStatus(
  id: string,
  status: 'queued' | 'running' | 'success' | 'failed',
  outputPath?: string,
  errorMessage?: string
): void {
  const db = getDatabase()
  const values: Record<string, unknown> = { status }
  if (outputPath) values.outputPath = outputPath
  if (errorMessage) values.errorMessage = errorMessage
  db.update(exports_).set(values).where(eq(exports_.id, id)).run()
}

export function updateExportMetadata(
  id: string,
  values: {
    resolution?: string | null
    videoCodec?: string | null
    audioCodec?: string | null
    bitrateKbps?: number | null
    fps?: number | null
    outputPath?: string | null
    errorMessage?: string | null
  }
): void {
  const db = getDatabase()
  db.update(exports_).set(values).where(eq(exports_.id, id)).run()
}

export function updateExportProgress(id: string, progress: number): void {
  const db = getDatabase()
  db.update(exports_).set({ progress }).where(eq(exports_.id, id)).run()
}

export function deleteExport(id: string): void {
  const db = getDatabase()
  db.delete(exports_).where(eq(exports_.id, id)).run()
}
