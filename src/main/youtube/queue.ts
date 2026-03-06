// Upload queue manager
// E5-S5.3: Resumable queue + playlist automation

import { eq } from 'drizzle-orm'
import { getDatabase } from '../db/index'
import { uploadJobs, exports_, trips } from '../db/schema'
import { getExport, updateExportStatus } from '../db/exports'
import { getSettings } from '../db/settings-queries'
import { uploadVideo, createPlaylist, addVideoToPlaylist } from './api'
import { isConnected } from './oauth'
import { randomUUID } from 'crypto'
import { existsSync } from 'fs'
import { formatYouTubeError } from '../errors'
import { probeFile } from '../ffmpeg/wrapper'

export type UploadJobRow = typeof uploadJobs.$inferSelect
export interface UploadJobView extends UploadJobRow {
  progress: number
  uploadedBytes: number | null
  totalBytes: number | null
  runtimeState: 'starting' | 'uploading' | null
}

export interface CreateUploadJobResult {
  job: UploadJobRow
  queueState: 'created' | 'requeued' | 'already_running' | 'already_uploaded'
}

interface UploadJobInput {
  exportId: string
  title: string
  description: string
  visibility: 'unlisted' | 'private' | 'public'
  forceReupload?: boolean
}

export interface QueueResult {
  uploaded: {
    jobId: string
    exportId: string
    videoId: string
    title: string
    playlistStatus: 'added' | 'not_requested' | 'failed'
    warning?: string
  }[]
  failed: { jobId: string; exportId: string; title: string; error: string; retryCount: number }[]
  skipped: { jobId: string; exportId: string; title: string; reason: string }[]
}

const activeQueueRuns = new Map<string, Promise<QueueResult>>()
const queueAbortControllers = new Map<string, AbortController>()
const cancelRequestedTrips = new Set<string>()
const uploadRuntimeState = new Map<string, {
  progress: number
  uploadedBytes: number
  totalBytes: number
  runtimeState: 'starting' | 'uploading'
}>()

function isQuotaExceededError(message: string | null | undefined): boolean {
  const value = (message || '').toLowerCase()
  return value.includes('quota exceeded') || value.includes('quotaexceeded') || value.includes('daily upload limit')
}

function setUploadRuntimeState(
  jobId: string,
  state: {
    progress: number
    uploadedBytes: number
    totalBytes: number
    runtimeState: 'starting' | 'uploading'
  }
): void {
  uploadRuntimeState.set(jobId, {
    ...state,
    progress: Math.max(0, Math.min(100, state.progress)),
  })
}

function clearUploadRuntimeState(jobId: string): void {
  uploadRuntimeState.delete(jobId)
}

// Create an upload job
export function createUploadJob(input: UploadJobInput): CreateUploadJobResult {
  const db = getDatabase()
  const existingJobs = db
    .select()
    .from(uploadJobs)
    .where(eq(uploadJobs.exportId, input.exportId))
    .all()
    .filter((job) => job.provider === 'youtube')

  const existingSuccessfulJob = existingJobs.find((job) => job.status === 'success')
  if (existingSuccessfulJob && !input.forceReupload) {
    return { job: existingSuccessfulJob, queueState: 'already_uploaded' }
  }

  const existingRunningJob = existingJobs.find((job) => job.status === 'running')
  if (existingRunningJob) {
    return { job: existingRunningJob, queueState: 'already_running' }
  }

  const reusableJob = existingJobs.find((job) =>
    job.status === 'queued' ||
    job.status === 'failed' ||
    job.status === 'skipped' ||
    job.status === 'paused'
  )

  if (reusableJob) {
    db.update(uploadJobs)
      .set({
        title: input.title,
        description: input.description,
        visibility: input.visibility,
        status: 'queued',
        skipReason: null,
        errorMessage: null,
        errorCode: null,
      })
      .where(eq(uploadJobs.id, reusableJob.id))
      .run()

    const freshJob = db.select().from(uploadJobs).where(eq(uploadJobs.id, reusableJob.id)).get()!
    return { job: freshJob, queueState: 'requeued' }
  }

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

  return {
    job: db.select().from(uploadJobs).where(eq(uploadJobs.id, id)).get()!,
    queueState: 'created',
  }
}

export function listUploadJobs(tripId: string): UploadJobView[] {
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
    .map((job) => {
      const runtime = uploadRuntimeState.get(job.id)
      return {
        ...job,
        progress: job.status === 'success' ? 100 : runtime?.progress ?? 0,
        uploadedBytes: runtime?.uploadedBytes ?? null,
        totalBytes: runtime?.totalBytes ?? null,
        runtimeState: runtime?.runtimeState ?? null,
      }
    })
}

export function updateJobStatus(
  jobId: string,
  status: 'queued' | 'running' | 'success' | 'failed' | 'paused' | 'skipped',
  extra?: {
    youtubeVideoId?: string | null
    youtubePlaylistId?: string | null
    errorMessage?: string | null
    errorCode?: string | null
    skipReason?: string | null
    retryCount?: number | null
  }
): void {
  const db = getDatabase()
  const values: Record<string, unknown> = { status }
  if (extra) {
    if ('youtubeVideoId' in extra) values.youtubeVideoId = extra.youtubeVideoId ?? null
    if ('youtubePlaylistId' in extra) values.youtubePlaylistId = extra.youtubePlaylistId ?? null
    if ('errorMessage' in extra) values.errorMessage = extra.errorMessage ?? null
    if ('errorCode' in extra) values.errorCode = extra.errorCode ?? null
    if ('skipReason' in extra) values.skipReason = extra.skipReason ?? null
    if ('retryCount' in extra && extra.retryCount !== undefined) values.retryCount = extra.retryCount
  }
  db.update(uploadJobs).set(values).where(eq(uploadJobs.id, jobId)).run()

  if (status !== 'running') {
    clearUploadRuntimeState(jobId)
  }
}

export function cancelUploadQueue(tripId: string): boolean {
  cancelRequestedTrips.add(tripId)
  const controller = queueAbortControllers.get(tripId)
  if (!controller) {
    return false
  }

  controller.abort()
  return true
}

/**
 * Run the upload queue for a trip.
 * Processes queued/failed jobs, skips missing, continues on error.
 */
export async function runUploadQueue(
  tripId: string,
  onProgress?: (jobId: string, status: string) => void
): Promise<QueueResult> {
  const activeRun = activeQueueRuns.get(tripId)
  if (activeRun) {
    return activeRun
  }

  const runner = (async (): Promise<QueueResult> => {
  cancelRequestedTrips.delete(tripId)
  const abortController = new AbortController()
  queueAbortControllers.set(tripId, abortController)
  const auth = await isConnected()
  if (!auth.connected) {
    throw new Error('Not connected to YouTube. Please connect first.')
  }

  const settings = getSettings()
  let maxConcurrency = settings.jobConcurrencyDefault
  let instabilityCount = 0
  let playlistId: string | null | undefined = undefined

  const result: QueueResult = {
    uploaded: [],
    failed: [],
    skipped: [],
  }
  const attemptedJobIds = new Set<string>()

  // Process jobs sequentially for reliability, but keep polling the DB so
  // newly queued jobs join the same active run instead of waiting for another kick.
  while (true) {
    if (cancelRequestedTrips.has(tripId)) {
      const pendingJobs = listUploadJobs(tripId).filter((job) => job.status === 'queued' || job.status === 'failed')
      for (const pendingJob of pendingJobs) {
        updateJobStatus(pendingJob.id, 'paused', {
          errorMessage: null,
          skipReason: 'Upload stopped by user',
        })
      }
      break
    }

    const nextJob = listUploadJobs(tripId)
      .filter((job) =>
        (job.status === 'queued' || job.status === 'failed') &&
        !attemptedJobIds.has(job.id)
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0]

    if (!nextJob) break
    const job = nextJob
    attemptedJobIds.add(job.id)

    const exportRecord = getExport(job.exportId)
    if (!exportRecord || !exportRecord.outputPath) {
      if (exportRecord) {
        updateExportStatus(exportRecord.id, 'failed', undefined, 'Export file missing')
      }
      updateJobStatus(job.id, 'skipped', {
        skipReason: 'Export not found or has no output file',
        errorMessage: null,
      })
      result.skipped.push({
        jobId: job.id,
        exportId: job.exportId,
        title: job.title || 'Untitled',
        reason: 'Export not found or has no output file',
      })
      continue
    }

    // Check if the export file exists
    if (!existsSync(exportRecord.outputPath)) {
      updateExportStatus(exportRecord.id, 'failed', undefined, 'Export file missing')
      updateJobStatus(job.id, 'skipped', {
        skipReason: 'Export file missing',
        errorMessage: null,
      })
      result.skipped.push({
        jobId: job.id,
        exportId: job.exportId,
        title: job.title || 'Untitled',
        reason: 'Export file missing',
      })
      continue
    }

    if (exportRecord.presetId !== 'source_original') {
      try {
        await probeFile(exportRecord.outputPath)
      } catch {
        updateExportStatus(exportRecord.id, 'failed', undefined, 'Export file is invalid')
        updateJobStatus(job.id, 'skipped', {
          skipReason: 'Export file is invalid',
          errorMessage: null,
        })
        result.skipped.push({
          jobId: job.id,
          exportId: job.exportId,
          title: job.title || 'Untitled',
          reason: 'Export file is invalid',
        })
        continue
      }
    }

    // Run the upload
    updateJobStatus(job.id, 'running', {
      skipReason: null,
      errorMessage: null,
      errorCode: null,
    })
    setUploadRuntimeState(job.id, {
      progress: 0,
      uploadedBytes: 0,
      totalBytes: 0,
      runtimeState: 'starting',
    })
    onProgress?.(job.id, 'uploading')

    try {
      const uploadResult = await uploadVideo(exportRecord.outputPath, {
        title: job.title || 'Untitled',
        description: job.description || '',
        visibility: (job.visibility as 'unlisted' | 'private' | 'public') || 'unlisted',
      }, abortController.signal, (progress) => {
        setUploadRuntimeState(job.id, {
          progress: progress.percent,
          uploadedBytes: progress.uploadedBytes,
          totalBytes: progress.totalBytes,
          runtimeState: 'uploading',
        })
      })

      let playlistStatus: 'added' | 'not_requested' | 'failed' = 'not_requested'
      let playlistWarning: string | undefined
      let playlistIdUsed: string | null = null

      if (settings.playlistAutoCreateDefault && playlistId === undefined) {
        playlistId = await ensureTripPlaylist(tripId)
      }

      if (playlistId && uploadResult.videoId) {
        try {
          await addVideoToPlaylist(playlistId, uploadResult.videoId)
          playlistStatus = 'added'
          playlistIdUsed = playlistId
        } catch {
          playlistStatus = 'failed'
          playlistWarning = 'Uploaded to YouTube, but adding it to the trip playlist failed.'
        }
      }

      updateJobStatus(job.id, 'success', {
        youtubeVideoId: uploadResult.videoId,
        youtubePlaylistId: playlistIdUsed,
        skipReason: null,
        errorMessage: null,
        errorCode: null,
      })

      result.uploaded.push({
        jobId: job.id,
        exportId: job.exportId,
        videoId: uploadResult.videoId,
        title: uploadResult.title,
        playlistStatus,
        warning: playlistWarning,
      })

      onProgress?.(job.id, 'done')
    } catch (err) {
      if (cancelRequestedTrips.has(tripId) || (err instanceof Error && err.name === 'AbortError')) {
        updateJobStatus(job.id, 'paused', {
          errorMessage: null,
          skipReason: 'Upload stopped by user',
        })
        onProgress?.(job.id, 'paused')
        continue
      }

      const errorMsg = formatYouTubeError(err instanceof Error ? err.message : 'Upload failed')
      const retryCount = (job.retryCount || 0) + 1

      updateJobStatus(job.id, 'failed', {
        errorMessage: errorMsg,
        retryCount,
      })

      result.failed.push({
        jobId: job.id,
        exportId: job.exportId,
        title: job.title || 'Untitled',
        error: errorMsg,
        retryCount,
      })

      instabilityCount++
      onProgress?.(job.id, 'failed')

      if (isQuotaExceededError(errorMsg)) {
        const pendingQueuedJobs = listUploadJobs(tripId).filter((candidate) => candidate.status === 'queued')
        for (const pendingJob of pendingQueuedJobs) {
          attemptedJobIds.add(pendingJob.id)
          updateJobStatus(pendingJob.id, 'failed', {
            errorMessage: errorMsg,
            retryCount: pendingJob.retryCount || 0,
          })
          result.failed.push({
            jobId: pendingJob.id,
            exportId: pendingJob.exportId,
            title: pendingJob.title || 'Untitled',
            error: errorMsg,
            retryCount: pendingJob.retryCount || 0,
          })
          onProgress?.(pendingJob.id, 'failed')
        }
        break
      }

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
  })()
    .finally(() => {
      activeQueueRuns.delete(tripId)
      queueAbortControllers.delete(tripId)
      cancelRequestedTrips.delete(tripId)
    })

  activeQueueRuns.set(tripId, runner)
  return runner
}

/**
 * Auto-create a playlist for a trip if enabled in settings.
 */
export async function ensureTripPlaylist(
  tripId: string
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
    if (trip?.date && trip?.name) {
      playlistTitle = `${trip.date} - ${trip.name}`
    } else if (trip?.date) {
      playlistTitle = trip.date
    } else {
      playlistTitle = trip?.name || 'Untitled Trip'
    }
  } else {
    playlistTitle = trip?.name || 'Untitled Trip'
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
