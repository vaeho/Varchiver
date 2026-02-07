// Upload queue manager
// E5-S5.3: Resumable queue + playlist automation

import { eq } from 'drizzle-orm'
import { getDatabase } from '../db/index'
import { uploadJobs, exports_, trips } from '../db/schema'
import { getExport } from '../db/exports'
import { getSettings } from '../db/settings-queries'
import { uploadVideo, createPlaylist, addVideoToPlaylist } from './api'
import { isConnected } from './oauth'
import { randomUUID } from 'crypto'
import { existsSync } from 'fs'
import { formatYouTubeError } from '../errors'

export type UploadJobRow = typeof uploadJobs.$inferSelect

interface UploadJobInput {
  exportId: string
  title: string
  description: string
  visibility: 'unlisted' | 'private' | 'public'
}

export interface QueueResult {
  uploaded: { jobId: string; videoId: string; title: string }[]
  failed: { jobId: string; error: string }[]
  skipped: { jobId: string; reason: string }[]
}

// Create an upload job
export function createUploadJob(input: UploadJobInput): UploadJobRow {
  const db = getDatabase()
  const id = randomUUID()

  db.insert(uploadJobs)
    .values({
      id,
      exportId: input.exportId,
      title: input.title,
      description: input.description,
      visibility: input.visibility,
      status: 'queued',
    })
    .run()

  return db.select().from(uploadJobs).where(eq(uploadJobs.id, id)).get()!
}

export function listUploadJobs(tripId: string): UploadJobRow[] {
  const db = getDatabase()
  // Join through exports to filter by trip
  return db
    .select({
      id: uploadJobs.id,
      exportId: uploadJobs.exportId,
      provider: uploadJobs.provider,
      visibility: uploadJobs.visibility,
      title: uploadJobs.title,
      description: uploadJobs.description,
      youtubeVideoId: uploadJobs.youtubeVideoId,
      youtubePlaylistId: uploadJobs.youtubePlaylistId,
      uploadSessionUrl: uploadJobs.uploadSessionUrl,
      status: uploadJobs.status,
      skipReason: uploadJobs.skipReason,
      retryCount: uploadJobs.retryCount,
      errorCode: uploadJobs.errorCode,
      errorMessage: uploadJobs.errorMessage,
      keepGeneratedFile: uploadJobs.keepGeneratedFile,
      createdAt: uploadJobs.createdAt,
    })
    .from(uploadJobs)
    .innerJoin(exports_, eq(uploadJobs.exportId, exports_.id))
    .where(eq(exports_.tripId, tripId))
    .all()
}

export function updateJobStatus(
  jobId: string,
  status: 'queued' | 'running' | 'success' | 'failed' | 'paused' | 'skipped',
  extra?: {
    youtubeVideoId?: string
    errorMessage?: string
    skipReason?: string
    retryCount?: number
  }
): void {
  const db = getDatabase()
  const values: Record<string, unknown> = { status }
  if (extra?.youtubeVideoId) values.youtubeVideoId = extra.youtubeVideoId
  if (extra?.errorMessage) values.errorMessage = extra.errorMessage
  if (extra?.skipReason) values.skipReason = extra.skipReason
  if (extra?.retryCount !== undefined) values.retryCount = extra.retryCount
  db.update(uploadJobs).set(values).where(eq(uploadJobs.id, jobId)).run()
}

/**
 * Run the upload queue for a trip.
 * Processes queued/failed jobs, skips missing, continues on error.
 */
export async function runUploadQueue(
  tripId: string,
  playlistId?: string,
  onProgress?: (jobId: string, status: string) => void
): Promise<QueueResult> {
  const auth = await isConnected()
  if (!auth.connected) {
    throw new Error('Not connected to YouTube. Please connect first.')
  }

  const settings = getSettings()
  let maxConcurrency = settings.jobConcurrencyDefault
  let instabilityCount = 0

  const jobs = listUploadJobs(tripId).filter(
    (j) => j.status === 'queued' || j.status === 'failed'
  )

  const result: QueueResult = {
    uploaded: [],
    failed: [],
    skipped: [],
  }

  // Process jobs (sequential for now, concurrency handled by limiting parallel)
  for (const job of jobs) {
    const exportRecord = getExport(job.exportId)
    if (!exportRecord || !exportRecord.outputPath) {
      updateJobStatus(job.id, 'skipped', {
        skipReason: 'Export not found or has no output file',
      })
      result.skipped.push({
        jobId: job.id,
        reason: 'Export not found or has no output file',
      })
      continue
    }

    // Check if the export file exists
    if (!existsSync(exportRecord.outputPath)) {
      updateJobStatus(job.id, 'skipped', {
        skipReason: 'Export file missing',
      })
      result.skipped.push({
        jobId: job.id,
        reason: 'Export file missing',
      })
      continue
    }

    // Run the upload
    updateJobStatus(job.id, 'running')
    onProgress?.(job.id, 'uploading')

    try {
      const uploadResult = await uploadVideo(exportRecord.outputPath, {
        title: job.title || 'Untitled',
        description: job.description || '',
        visibility: (job.visibility as 'unlisted' | 'private' | 'public') || 'unlisted',
      })

      updateJobStatus(job.id, 'success', {
        youtubeVideoId: uploadResult.videoId,
      })

      result.uploaded.push({
        jobId: job.id,
        videoId: uploadResult.videoId,
        title: uploadResult.title,
      })

      // Add to playlist if provided
      if (playlistId && uploadResult.videoId) {
        try {
          await addVideoToPlaylist(playlistId, uploadResult.videoId)
        } catch {
          // Non-fatal: video uploaded but playlist add failed
        }
      }

      onProgress?.(job.id, 'done')
    } catch (err) {
      const errorMsg = formatYouTubeError(err instanceof Error ? err.message : 'Upload failed')
      const retryCount = (job.retryCount || 0) + 1

      updateJobStatus(job.id, 'failed', {
        errorMessage: errorMsg,
        retryCount,
      })

      result.failed.push({
        jobId: job.id,
        error: errorMsg,
      })

      instabilityCount++
      onProgress?.(job.id, 'failed')

      // Auto-fallback: reduce concurrency on repeated failures
      if (
        settings.jobConcurrencyFallbackEnabled &&
        instabilityCount >= 2 &&
        maxConcurrency > 1
      ) {
        maxConcurrency = 1
      }
    }
  }

  return result
}

/**
 * Auto-create a playlist for a trip if enabled in settings.
 */
export async function ensureTripPlaylist(
  tripId: string,
  tripName: string,
  tripDate: string | null
): Promise<string | null> {
  const settings = getSettings()
  if (!settings.playlistAutoCreateDefault) return null

  const auth = await isConnected()
  if (!auth.connected) return null

  // Check if trip already has a playlist
  const db = getDatabase()
  const trip = db.select().from(trips).where(eq(trips.id, tripId)).get()
  if (trip?.youtubePlaylistId) return trip.youtubePlaylistId

  // Build playlist name
  let playlistTitle: string
  if (settings.playlistNameFormat === 'date_tripname') {
    if (tripDate && tripName) {
      playlistTitle = `${tripDate} - ${tripName}`
    } else if (tripDate) {
      playlistTitle = tripDate
    } else {
      playlistTitle = tripName || 'Untitled Trip'
    }
  } else {
    playlistTitle = tripName || 'Untitled Trip'
  }

  try {
    const result = await createPlaylist(playlistTitle)

    // Store playlist ID on the trip
    db.update(trips)
      .set({ youtubePlaylistId: result.playlistId })
      .where(eq(trips.id, tripId))
      .run()

    return result.playlistId
  } catch {
    return null
  }
}
