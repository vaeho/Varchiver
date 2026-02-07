// Proxy generation via FFmpeg
// E2-S2.2-T03: Generate proxies lazily on first preview request

import { spawn, execFile, type ChildProcess } from 'child_process'
import { promisify } from 'util'
import { existsSync, unlinkSync } from 'fs'
import { join } from 'path'
import { getProxiesPath } from '../paths'
import { getFfmpegPath } from './wrapper'

const execFileAsync = promisify(execFile)

// In-flight proxy generation tracking
const inFlight = new Map<string, { promise: Promise<string>; process: ChildProcess }>()

// Cache whether VideoToolbox is available (macOS hardware encoder)
let _vtAvailable: boolean | null = null

async function isVideoToolboxAvailable(): Promise<boolean> {
  if (_vtAvailable !== null) return _vtAvailable
  if (process.platform !== 'darwin') {
    _vtAvailable = false
    return false
  }
  try {
    const ffmpeg = getFfmpegPath()
    const { stdout } = await execFileAsync(ffmpeg, ['-encoders'], { timeout: 5000 })
    _vtAvailable = stdout.includes('h264_videotoolbox')
    return _vtAvailable
  } catch {
    _vtAvailable = false
    return false
  }
}

/**
 * Generate a 720p H.264 proxy for fast preview/editing.
 * Uses VideoToolbox hardware encoding on macOS for speed.
 * Returns the proxy file path. Skips if already exists.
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

  const useHw = await isVideoToolboxAvailable()
  const entry = doGenerateProxy(sourcePath, outputPath, useHw)
  inFlight.set(assetId, entry)

  try {
    const result = await entry.promise
    return result
  } catch (err) {
    // If hardware encoding failed, retry with software
    if (useHw) {
      // Clean up partial file
      try { unlinkSync(outputPath) } catch { /* ignore */ }
      const swEntry = doGenerateProxy(sourcePath, outputPath, false)
      inFlight.set(assetId, swEntry)
      try {
        return await swEntry.promise
      } finally {
        inFlight.delete(assetId)
      }
    }
    throw err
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
  useHardware: boolean
): { promise: Promise<string>; process: ChildProcess } {
  const ffmpeg = getFfmpegPath()

  const args: string[] = []

  if (useHardware) {
    // macOS VideoToolbox: hardware decode + encode
    args.push(
      '-hwaccel', 'videotoolbox',
      '-i', sourcePath,
      '-vf', 'scale=-2:720,format=nv12',
      '-c:v', 'h264_videotoolbox',
      '-pix_fmt', 'yuv420p',
      '-b:v', '2M',
      '-g', '30',          // keyframe every 30 frames for reliable seeking
      '-c:a', 'aac',
      '-b:a', '128k',
      '-movflags', '+faststart',
      '-y', outputPath,
    )
  } else {
    // Software fallback
    args.push(
      '-threads', '4',
      '-i', sourcePath,
      '-vf', 'scale=-2:720',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '28',
      '-g', '30',          // keyframe every 30 frames for reliable seeking
      '-x264-params', 'threads=4:lookahead_threads=1',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-movflags', '+faststart',
      '-y', outputPath,
    )
  }

  const proc = spawn(ffmpeg, args)

  const promise = new Promise<string>((resolve, reject) => {
    let stderr = ''

    proc.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString()
    })

    const timeout = setTimeout(() => {
      proc.kill('SIGTERM')
      reject(new Error('Proxy generation timed out (10 minutes)'))
    }, 600_000)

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
