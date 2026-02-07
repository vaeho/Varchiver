// Thumbnail generation via FFmpeg
// E2-S2.2-T02: Generate and cache thumbnails

import { execFile } from 'child_process'
import { promisify } from 'util'
import { existsSync, mkdirSync } from 'fs'
import { join, basename } from 'path'
import { getThumbnailsPath } from '../paths'
import { getFfmpegPath } from './wrapper'

const execFileAsync = promisify(execFile)

export async function generateThumbnail(
  videoPath: string,
  assetId: string,
  timestampSec: number = 1
): Promise<string> {
  const thumbDir = getThumbnailsPath()
  const outputPath = join(thumbDir, `${assetId}.jpg`)

  // Skip if already exists
  if (existsSync(outputPath)) {
    return outputPath
  }

  const ffmpeg = getFfmpegPath()

  await execFileAsync(ffmpeg, [
    '-ss', String(timestampSec),
    '-i', videoPath,
    '-vframes', '1',
    '-q:v', '6',
    '-vf', 'scale=320:-2',
    '-y',
    outputPath,
  ])

  return outputPath
}

export async function generateThumbnailAtPercent(
  videoPath: string,
  assetId: string,
  durationMs: number,
  percent: number = 10
): Promise<string> {
  const seekSec = Math.max(0, (durationMs / 1000) * (percent / 100))
  return generateThumbnail(videoPath, assetId, seekSec)
}
