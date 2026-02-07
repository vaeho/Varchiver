// YouTube Data API v3 wrapper
// E5-S5.2/S5.3: Upload and playlist operations

import { createReadStream, statSync } from 'fs'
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

interface PlaylistResult {
  playlistId: string
  title: string
}

/**
 * Upload a video to YouTube using resumable upload protocol.
 */
export async function uploadVideo(
  filePath: string,
  metadata: UploadMetadata,
  onProgress?: (percent: number) => void
): Promise<UploadResult> {
  const token = await getAccessToken()
  const fileSize = statSync(filePath).size

  // Step 1: Initiate resumable upload
  const initResponse = await fetch(
    `${API_BASE}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'X-Upload-Content-Length': String(fileSize),
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: JSON.stringify({
        snippet: {
          title: metadata.title,
          description: metadata.description,
          tags: metadata.tags || [],
        },
        status: {
          privacyStatus: metadata.visibility,
          selfDeclaredMadeForKids: false,
        },
      }),
    }
  )

  if (!initResponse.ok) {
    const err = await initResponse.text()
    throw new Error(`Upload init failed: ${err}`)
  }

  const uploadUrl = initResponse.headers.get('location')
  if (!uploadUrl) throw new Error('No upload URL returned')

  // Step 2: Upload the file
  const fileBuffer = await readFileAsBuffer(filePath)

  const uploadResponse = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Length': String(fileSize),
    },
    body: fileBuffer,
  })

  if (!uploadResponse.ok) {
    const err = await uploadResponse.text()
    throw new Error(`Upload failed: ${err}`)
  }

  const result = (await uploadResponse.json()) as {
    id: string
    snippet: { title: string }
  }

  onProgress?.(100)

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

/**
 * Read a file into a Buffer for upload.
 */
async function readFileAsBuffer(filePath: string): Promise<Buffer> {
  const { readFile } = await import('fs/promises')
  return readFile(filePath)
}
