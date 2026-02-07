// Proxy generation via FFmpeg
// E2-S2.2-T03: Generate proxies lazily on first preview request

import { spawn, type ChildProcess } from 'child_process'
import { existsSync } from 'fs'
import { join } from 'path'
import { getProxiesPath } from '../paths'
import { getFfmpegPath } from './wrapper'

// In-flight proxy generation tracking
const inFlight = new Map<string, { promise: Promise<string>; process: ChildProcess }>()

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
    return existing.promise
  }

  const entry = doGenerateProxy(sourcePath, outputPath, assetId)
  inFlight.set(assetId, entry)

  try {
    return await entry.promise
  } finally {
    inFlight.delete(assetId)
  }
}

/**
 * Cancel an in-flight proxy generation.
 */
export function cancelProxy(assetId: string): void {
  const entry = inFlight.get(assetId)
  if (entry) {
    entry.process.kill('SIGTERM')
    inFlight.delete(assetId)
  }
}

function doGenerateProxy(
  sourcePath: string,
  outputPath: string,
  _assetId: string
): { promise: Promise<string>; process: ChildProcess } {
  const ffmpeg = getFfmpegPath()

  const proc = spawn(ffmpeg, [
    '-threads', '2',
    '-i', sourcePath,
    '-vf', 'scale=-2:720',
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '28',
    '-x264-params', 'threads=2:lookahead_threads=1',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    '-y',
    outputPath,
  ])

  const promise = new Promise<string>((resolve, reject) => {
    let stderr = ''

    proc.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString()
    })

    const timeout = setTimeout(() => {
      proc.kill('SIGTERM')
      reject(new Error('Proxy generation timed out (5 minutes)'))
    }, 300_000)

    proc.on('close', (code) => {
      clearTimeout(timeout)
      if (code === 0) {
        resolve(outputPath)
      } else {
        reject(new Error(`FFmpeg exited with code ${code}: ${stderr.slice(-500)}`))
      }
    })

    proc.on('error', (err) => {
      clearTimeout(timeout)
      reject(err)
    })
  })

  return { promise, process: proc }
}
