// Export presets
// E4-S4.1: Presets + advanced controls

import { execFile } from 'child_process'
import { promisify } from 'util'
import { getFfmpegPath } from '../ffmpeg/wrapper'

const execFileAsync = promisify(execFile)

export interface ExportPreset {
  id: 'high' | 'balanced' | 'smaller' | 'advanced_custom'
  label: string
  description: string
  targetResolution: string
  bitrate: number // kbps
  codec: 'h265' | 'h264'
  fpsMode: 'preserve' | 'cap60'
  container: 'mp4'
}

export const PRESETS: Record<string, ExportPreset> = {
  high: {
    id: 'high',
    label: 'High',
    description: '4K source target, 45 Mbps, H.265, preserve fps',
    targetResolution: 'source',
    bitrate: 45_000,
    codec: 'h265',
    fpsMode: 'preserve',
    container: 'mp4',
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    description: '4K source target, 24 Mbps, H.265, preserve fps',
    targetResolution: 'source',
    bitrate: 24_000,
    codec: 'h265',
    fpsMode: 'preserve',
    container: 'mp4',
  },
  smaller: {
    id: 'smaller',
    label: 'Smaller / Faster',
    description: '1080p for 4K source, 12 Mbps, H.264, fps cap 60',
    targetResolution: '1080p',
    bitrate: 12_000,
    codec: 'h264',
    fpsMode: 'cap60',
    container: 'mp4',
  },
}

export interface AdvancedExportSettings {
  resolution: string // e.g. 'source', '1080p', '720p', or 'WxH'
  bitrate: number // kbps
  codec: 'h265' | 'h264'
  fpsMode: 'preserve' | 'cap60' | 'cap30'
  container: 'mp4'
}

/**
 * Check if H.265 encoding is available by testing with FFmpeg
 */
export async function isH265Available(): Promise<boolean> {
  try {
    const ffmpeg = getFfmpegPath()
    const { stdout } = await execFileAsync(ffmpeg, ['-encoders'])
    return stdout.includes('libx265')
  } catch {
    return false
  }
}
