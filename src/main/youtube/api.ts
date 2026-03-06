// YouTube Data API v3 wrapper
// E5-S5.2/S5.3: Upload and playlist operations

import { createReadStream, statSync } from 'fs'
import { request as httpsRequest } from 'https'
import { getAccessToken } from './oauth'

const API_BASE = 'https://www.googleapis.com'

interface UploadMetadata {
  title: string
  description: string
  visibility: 'unlisted' | 'private' | 'public'
  tags?: string[]
}

interface UploadResult {
  videoId: string
  title: string
}

interface UploadProgress {
  percent: number
  uploadedBytes: number
  totalBytes: number
}

interface ChunkUploadResult {
  complete: boolean
  responseBody?: {
    id: string
    snippet: { title: string }
  }
  uploadedBytes?: number
}

const UPLOAD_CHUNK_SIZE = 8 * 1024 * 1024
const REQUEST_TIMEOUT_MS = 30_000

function createAbortError(): Error {
  const error = new Error('Upload aborted')
  error.name = 'AbortError'
  return error
}

function createTimeoutError(message: string): Error {
  return new Error(message)
}

function startResumableUpload(
  token: string,
  fileSize: number,
  metadata: UploadMetadata,
  signal?: AbortSignal
): Promise<string> {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      snippet: {
        title: metadata.title,
        description: metadata.description,
        tags: metadata.tags || [],
      },
      status: {
        privacyStatus: metadata.visibility,
        selfDeclaredMadeForKids: false,
      },
    })

    const request = httpsRequest(new URL(`${API_BASE}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status`), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Content-Length': String(Buffer.byteLength(body)),
        'X-Upload-Content-Length': String(fileSize),
        'X-Upload-Content-Type': 'video/mp4',
      },
    }, (response) => {
      const bodyChunks: Buffer[] = []

      response.on('data', (chunk: string | Buffer) => {
        bodyChunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
      })

      response.on('end', () => {
        const responseBody = Buffer.concat(bodyChunks).toString()
        if ((response.statusCode ?? 0) < 200 || (response.statusCode ?? 0) >= 300) {
          reject(new Error(`Upload init failed: ${responseBody || `HTTP ${response.statusCode}`}`))
          return
        }

        const uploadUrl = response.headers.location
        const resolvedUrl = Array.isArray(uploadUrl) ? uploadUrl[0] : uploadUrl
        if (!resolvedUrl) {
          reject(new Error('No upload URL returned'))
          return
        }

        resolve(resolvedUrl)
      })
    })

    request.setTimeout(REQUEST_TIMEOUT_MS, () => {
      request.destroy(createTimeoutError('Upload session start timed out'))
    })

    request.on('error', reject)

    const abortUpload = () => {
      request.destroy(createAbortError())
    }

    if (signal) {
      if (signal.aborted) {
        abortUpload()
        return
      }
      signal.addEventListener('abort', abortUpload, { once: true })
    }

    request.on('close', () => {
      if (signal) {
        signal.removeEventListener('abort', abortUpload)
      }
    })

    request.end(body)
  })
}

function uploadChunk(
  uploadUrl: string,
  token: string,
  filePath: string,
  start: number,
  end: number,
  totalBytes: number,
  signal?: AbortSignal,
  onChunkProgress?: (uploadedBytes: number) => void
): Promise<ChunkUploadResult> {
  return new Promise((resolve, reject) => {
    const url = new URL(uploadUrl)
    const chunkLength = end - start + 1
    const request = httpsRequest(url, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'video/mp4',
        'Content-Length': String(chunkLength),
        'Content-Range': `bytes ${start}-${end}/${totalBytes}`,
      },
    }, (response) => {
      const bodyChunks: Buffer[] = []

      response.on('data', (chunk: string | Buffer) => {
        bodyChunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
      })

      response.on('end', () => {
        const body = Buffer.concat(bodyChunks).toString()

        if (response.statusCode === 308) {
          const rangeHeader = response.headers.range
          const uploadedRange = Array.isArray(rangeHeader) ? rangeHeader[0] : rangeHeader
          const uploadedEnd = uploadedRange?.match(/bytes=0-(\d+)/)?.[1]
          resolve({
            complete: false,
            uploadedBytes: uploadedEnd ? Number.parseInt(uploadedEnd, 10) + 1 : end + 1,
          })
          return
        }

        if ((response.statusCode ?? 0) < 200 || (response.statusCode ?? 0) >= 300) {
          reject(new Error(`Upload failed: ${body || `HTTP ${response.statusCode}`}`))
          return
        }

        try {
          resolve({
            complete: true,
            responseBody: JSON.parse(body) as { id: string; snippet: { title: string } },
            uploadedBytes: end + 1,
          })
        } catch (error) {
          reject(error)
        }
      })
    })

    request.setTimeout(120_000, () => {
      request.destroy(new Error('Upload request timed out'))
    })

    request.on('error', reject)

    const abortUpload = () => {
      request.destroy(createAbortError())
    }

    if (signal) {
      if (signal.aborted) {
        abortUpload()
        return
      }
      signal.addEventListener('abort', abortUpload, { once: true })
    }

    const uploadStream = createReadStream(filePath, { start, end })
    let uploadedInChunk = 0

    uploadStream.on('data', (chunk: string | Buffer) => {
      const buffer = typeof chunk === 'string' ? Buffer.from(chunk) : chunk
      uploadedInChunk += buffer.length
      onChunkProgress?.(Math.min(start + uploadedInChunk, totalBytes))
    })

    uploadStream.on('error', (error) => {
      request.destroy(error)
    })

    request.on('close', () => {
      if (signal) {
        signal.removeEventListener('abort', abortUpload)
      }
    })

    uploadStream.pipe(request)
  })
}

interface PlaylistResult {
  playlistId: string
  title: string
}

export interface VideoProcessingStatus {
  videoId: string
  uploadStatus: string | null
  processingStatus: string | null
  rejectionReason: string | null
  failureReason: string | null
}

/**
 * Upload a video to YouTube using resumable upload protocol.
 */
export async function uploadVideo(
  filePath: string,
  metadata: UploadMetadata,
  signal?: AbortSignal,
  onProgress?: (progress: UploadProgress) => void
): Promise<UploadResult> {
  const token = await getAccessToken()
  const fileSize = statSync(filePath).size

  const uploadUrl = await startResumableUpload(token, fileSize, metadata, signal)

  let uploadedBytes = 0
  let result: { id: string; snippet: { title: string } } | null = null

  onProgress?.({
    percent: 0,
    uploadedBytes: 0,
    totalBytes: fileSize,
  })

  while (uploadedBytes < fileSize) {
    const chunkEnd = Math.min(uploadedBytes + UPLOAD_CHUNK_SIZE, fileSize) - 1
    const chunkResult = await uploadChunk(
      uploadUrl,
      token,
      filePath,
      uploadedBytes,
      chunkEnd,
      fileSize,
      signal,
      (bytesSent) => {
        onProgress?.({
          percent: Math.max(0, Math.min(100, (bytesSent / fileSize) * 100)),
          uploadedBytes: bytesSent,
          totalBytes: fileSize,
        })
      }
    )

    uploadedBytes = chunkResult.uploadedBytes ?? (chunkEnd + 1)

    onProgress?.({
      percent: Math.max(0, Math.min(100, (uploadedBytes / fileSize) * 100)),
      uploadedBytes,
      totalBytes: fileSize,
    })

    if (chunkResult.complete) {
      result = chunkResult.responseBody ?? null
      break
    }
  }

  if (!result) {
    throw new Error('Upload ended before YouTube confirmed the video resource.')
  }

  return {
    videoId: result.id,
    title: result.snippet.title,
  }
}

/**
 * Create a YouTube playlist.
 */
export async function createPlaylist(
  title: string,
  description: string = '',
  visibility: 'unlisted' | 'private' | 'public' = 'unlisted'
): Promise<PlaylistResult> {
  const token = await getAccessToken()

  const response = await fetch(
    `${API_BASE}/youtube/v3/playlists?part=snippet,status`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        snippet: {
          title,
          description,
        },
        status: {
          privacyStatus: visibility,
        },
      }),
    }
  )

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`Create playlist failed: ${err}`)
  }

  const data = (await response.json()) as {
    id: string
    snippet: { title: string }
  }

  return {
    playlistId: data.id,
    title: data.snippet.title,
  }
}

/**
 * Add a video to a playlist.
 */
export async function addVideoToPlaylist(
  playlistId: string,
  videoId: string
): Promise<void> {
  const token = await getAccessToken()

  const response = await fetch(
    `${API_BASE}/youtube/v3/playlistItems?part=snippet`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        snippet: {
          playlistId,
          resourceId: {
            kind: 'youtube#video',
            videoId,
          },
        },
      }),
    }
  )

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`Add to playlist failed: ${err}`)
  }
}

export async function getVideoProcessingStatuses(videoIds: string[]): Promise<VideoProcessingStatus[]> {
  if (videoIds.length === 0) return []

  const token = await getAccessToken()
  const response = await fetch(
    `${API_BASE}/youtube/v3/videos?part=status,processingDetails&id=${encodeURIComponent(videoIds.join(','))}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  )

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`Video status lookup failed: ${err}`)
  }

  const data = (await response.json()) as {
    items?: Array<{
      id: string
      status?: {
        uploadStatus?: string
        rejectionReason?: string
      }
      processingDetails?: {
        processingStatus?: string
        processingFailureReason?: string
      }
    }>
  }

  return (data.items ?? []).map((item) => ({
    videoId: item.id,
    uploadStatus: item.status?.uploadStatus ?? null,
    processingStatus: item.processingDetails?.processingStatus ?? null,
    rejectionReason: item.status?.rejectionReason ?? null,
    failureReason: item.processingDetails?.processingFailureReason ?? null,
  }))
}
