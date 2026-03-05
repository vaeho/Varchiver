// Proxy generation via FFmpeg
// E2-S2.2-T03: Generate proxies lazily on first preview request

import { spawn, execFile, type ChildProcess } from 'child_process'
import { promisify } from 'util'
import { existsSync, renameSync, unlinkSync } from 'fs'
import { join } from 'path'
import { getProxiesPath } from '../paths'
import { getFfmpegPath } from './wrapper'

const execFileAsync = promisify(execFile)

// In-flight proxy generation tracking
const inFlight = new Map<string, { promise: Promise<string>; process: ChildProcess | null }>()
const validatedPlayable = new Set<string>()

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

function safeDelete(path: string): void {
  try {
    if (existsSync(path)) {
      unlinkSync(path)
    }
  } catch {
    // Ignore cleanup errors.
  }
}

async function isPlayableProxy(path: string): Promise<boolean> {
  if (validatedPlayable.has(path)) return true

  try {
    const ffmpeg = getFfmpegPath()

    // Decode a short segment from the start.
    await execFileAsync(
      ffmpeg,
      [
        '-v', 'error',
        '-xerror',
        '-i', path,
        '-map', '0:v:0',
        '-an',
        '-t', '8',
        '-f', 'null',
        '-',
      ],
      { timeout: 30000 },
    )

    // Decode one frame near the tail to catch truncated/partial files.
    await execFileAsync(
      ffmpeg,
      [
        '-v', 'error',
        '-xerror',
        '-sseof', '-2',
        '-i', path,
        '-map', '0:v:0',
        '-an',
        '-frames:v', '1',
        '-f', 'null',
        '-',
      ],
      { timeout: 20000 },
    )

    validatedPlayable.add(path)
    return true
  } catch {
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
  const tempPath = `${outputPath}.tmp.mp4`
  const legacyTempPath = `${outputPath}.tmp`

  // Already generated (validate, and regenerate if proxy is corrupted/partial).
  if (existsSync(outputPath)) {
    if (await isPlayableProxy(outputPath)) {
      return outputPath
    }
    console.warn(`[Proxy] Existing proxy is invalid, regenerating: ${outputPath}`)
    validatedPlayable.delete(outputPath)
    safeDelete(outputPath)
  }

  // Deduplicate concurrent requests for the same asset
  const existing = inFlight.get(assetId)
  if (existing) {
    return existing.promise
  }

  const finalizeProxy = async (generatedPath: string): Promise<string> => {
    if (!(await isPlayableProxy(generatedPath))) {
      throw new Error('Generated proxy failed validation')
    }
    safeDelete(outputPath)
    renameSync(generatedPath, outputPath)
    validatedPlayable.add(outputPath)
    validatedPlayable.delete(generatedPath)
    return outputPath
  }

  const entry: { promise: Promise<string>; process: ChildProcess | null } = {
    process: null,
    promise: Promise.resolve(outputPath),
  }

  entry.promise = (async () => {
      // Clean stale temp files from interrupted generations.
      validatedPlayable.delete(tempPath)
      validatedPlayable.delete(legacyTempPath)
      safeDelete(tempPath)
      safeDelete(legacyTempPath)

      const useHw = await isVideoToolboxAvailable()
      const hwEntry = doGenerateProxy(sourcePath, tempPath, useHw)
      entry.process = hwEntry.process

      try {
        return await finalizeProxy(await hwEntry.promise)
      } catch (err) {
        // If hardware encoding failed, retry with software.
        if (!useHw) {
          validatedPlayable.delete(tempPath)
          safeDelete(tempPath)
          throw err
        }

        validatedPlayable.delete(tempPath)
        safeDelete(tempPath)

        const swEntry = doGenerateProxy(sourcePath, tempPath, false)
        entry.process = swEntry.process
        try {
          return await finalizeProxy(await swEntry.promise)
        } catch (swErr) {
          validatedPlayable.delete(tempPath)
          safeDelete(tempPath)
          throw swErr
        }
      } finally {
        entry.process = null
        inFlight.delete(assetId)
      }
    })()

  // Register before work starts so concurrent callers share this promise.
  inFlight.set(assetId, entry)
  return entry.promise
}

/**
 * Cancel an in-flight proxy generation.
 */
export function cancelProxy(assetId: string): void {
  const entry = inFlight.get(assetId)
  if (entry?.process) {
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
      '-map', '0:v:0',
      '-map', '0:a:0?',
      '-vf', 'scale=-2:720,format=nv12',
      '-c:v', 'h264_videotoolbox',
      '-pix_fmt', 'yuv420p',
      '-b:v', '2M',
      '-g', '30',          // keyframe every 30 frames for reliable seeking
      '-c:a', 'aac',
      '-b:a', '128k',
      '-movflags', '+faststart',
      '-write_tmcd', '0',
      '-f', 'mp4',
      '-y', outputPath,
    )
  } else {
    // Software fallback
    args.push(
      '-threads', '4',
      '-i', sourcePath,
      '-map', '0:v:0',
      '-map', '0:a:0?',
      '-vf', 'scale=-2:720',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '28',
      '-g', '30',          // keyframe every 30 frames for reliable seeking
      '-x264-params', 'threads=4:lookahead_threads=1',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-movflags', '+faststart',
      '-write_tmcd', '0',
      '-f', 'mp4',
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
