// FFmpeg/FFprobe integration wrapper
// E1-S1.0-T08

import { execFile } from 'child_process'
import { promisify } from 'util'
import { existsSync } from 'fs'
import { join } from 'path'
import { app } from 'electron'
import type { MediaMetadata } from '../../shared/types'

const execFileAsync = promisify(execFile)

// Resolve bundled or system FFprobe/FFmpeg binary paths
function getBinaryPath(name: 'ffprobe' | 'ffmpeg'): string {
  // In production, binaries are in the resources directory
  if (app.isPackaged) {
    const resourcesPath = process.resourcesPath
    const platformBin = process.platform === 'win32' ? `${name}.exe` : name
    const bundledPath = join(resourcesPath, 'resources', 'bin', platformBin)
    if (existsSync(bundledPath)) {
      return bundledPath
    }
  }

  // In development, check local resources directory
  const devPath = join(
    app.getAppPath(),
    'resources',
    'bin',
    process.platform === 'win32' ? `${name}.exe` : name
  )
  if (existsSync(devPath)) {
    return devPath
  }

  // Try npm static packages (ffmpeg-static / ffprobe-static)
  try {
    if (name === 'ffmpeg') {
      // ffmpeg-static exports the binary path as a string
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const staticPath = require('ffmpeg-static') as string
      if (staticPath && existsSync(staticPath)) {
        return staticPath
      }
    } else {
      // ffprobe-static exports { path: string }
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const staticModule = require('ffprobe-static') as { path: string }
      if (staticModule?.path && existsSync(staticModule.path)) {
        return staticModule.path
      }
    }
  } catch {
    // Package not installed or not accessible
  }

  // Fallback to system PATH
  return name
}

let _ffprobePath: string | null = null
let _ffmpegPath: string | null = null

export function getFfprobePath(): string {
  if (!_ffprobePath) {
    _ffprobePath = getBinaryPath('ffprobe')
  }
  return _ffprobePath
}

export function getFfmpegPath(): string {
  if (!_ffmpegPath) {
    _ffmpegPath = getBinaryPath('ffmpeg')
  }
  return _ffmpegPath
}

export async function probeFile(filePath: string): Promise<MediaMetadata> {
  const ffprobe = getFfprobePath()

  const { stdout } = await execFileAsync(ffprobe, [
    '-v', 'quiet',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    filePath,
  ])

  const data = JSON.parse(stdout)
  const videoStream = data.streams?.find(
    (s: Record<string, unknown>) => s.codec_type === 'video'
  )
  const audioStream = data.streams?.find(
    (s: Record<string, unknown>) => s.codec_type === 'audio'
  )
  const format = data.format || {}

  // Parse FPS from r_frame_rate (e.g., "30000/1001" or "30/1")
  let fps = 0
  if (videoStream?.r_frame_rate) {
    const parts = videoStream.r_frame_rate.split('/')
    if (parts.length === 2) {
      fps = Math.round((Number(parts[0]) / Number(parts[1])) * 100) / 100
    }
  }

  return {
    filePath,
    duration: parseFloat(format.duration || '0') * 1000, // Convert to ms
    width: videoStream?.width || 0,
    height: videoStream?.height || 0,
    fps,
    codec: videoStream?.codec_name || 'unknown',
    audioCodec: audioStream?.codec_name || null,
    bitrate: parseInt(format.bit_rate || '0', 10),
    fileSize: parseInt(format.size || '0', 10),
    creationTime: format.tags?.creation_time || null,
  }
}

// Verify FFprobe is available
export async function verifyFfprobe(): Promise<boolean> {
  try {
    const ffprobe = getFfprobePath()
    await execFileAsync(ffprobe, ['-version'])
    return true
  } catch {
    return false
  }
}

// Verify FFmpeg is available
export async function verifyFfmpeg(): Promise<boolean> {
  try {
    const ffmpeg = getFfmpegPath()
    await execFileAsync(ffmpeg, ['-version'])
    return true
  } catch {
    return false
  }
}
