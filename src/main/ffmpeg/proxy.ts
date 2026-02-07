// Proxy generation via FFmpeg
// E2-S2.2-T03: Generate proxies lazily on first preview request

import { execFile } from 'child_process'
import { promisify } from 'util'
import { existsSync } from 'fs'
import { join } from 'path'
import { getProxiesPath } from '../paths'
import { getFfmpegPath } from './wrapper'

const execFileAsync = promisify(execFile)

// In-flight proxy generation promises to avoid duplicate work
const inFlight = new Map<string, Promise<string>>()

/**
 * Generate a 720p H.264 proxy for fast preview/editing.
 * Returns the proxy file path. Skips if already exists.
 * Uses lazy strategy: only called on first preview request.
 */
export async function generateProxy(
  sourcePath: string,
  assetId: string
): Promise<string> {
  const proxyDir = getProxiesPath()
  const outputPath = join(proxyDir, `${assetId}.mp4`)

  // Already generated
  if (existsSync(outputPath)) {
    return outputPath
  }

  // Deduplicate concurrent requests for the same asset
  const existing = inFlight.get(assetId)
  if (existing) {
    return existing
  }

  const promise = doGenerateProxy(sourcePath, outputPath, assetId)
  inFlight.set(assetId, promise)

  try {
    return await promise
  } finally {
    inFlight.delete(assetId)
  }
}

async function doGenerateProxy(
  sourcePath: string,
  outputPath: string,
  _assetId: string
): Promise<string> {
  const ffmpeg = getFfmpegPath()

  await execFileAsync(
    ffmpeg,
    [
      '-i',
      sourcePath,
      '-vf',
      'scale=-2:720',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '28',
      '-threads',
      '4',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      '-y',
      outputPath,
    ],
    { timeout: 300_000 } // 5 minute timeout for long videos
  )

  return outputPath
}
