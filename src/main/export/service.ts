// Export service - builds and runs FFmpeg export commands
// E4-S4.1: Export pipeline with presets
// E4-S4.2: Advanced edit modules (crop, zoom, mute)

import { execFile } from 'child_process'
import { promisify } from 'util'
import { existsSync, writeFileSync, unlinkSync } from 'fs'
import { join, basename } from 'path'
import { getFfmpegPath } from '../ffmpeg/wrapper'
import { getExportsPath } from '../paths'
import { getAsset, getAssetByClipId } from '../db/assets'
import { getClip, type ClipRow } from '../db/clips'
import { getSequenceByAssetId, getSequenceItems } from '../db/sequences'
import { PRESETS, isH265Available, type AdvancedExportSettings } from './presets'
import { randomUUID } from 'crypto'
import { formatFFmpegError } from '../errors'

const execFileAsync = promisify(execFile)

interface EditableMediaSegment {
  id: string
  assetId: string
  startMs: number
  endMs: number
  audioMode: string
  cropRegion: string | null
  zoomPreset: string | null
}

export interface ExportOptions {
  sourceType: 'clip' | 'asset' | 'sequence'
  sourceId: string
  presetId: 'high' | 'balanced' | 'smaller' | 'advanced_custom'
  advancedSettings?: AdvancedExportSettings
}

export interface ExportResult {
  success: boolean
  outputPath?: string
  error?: string
  h265Fallback?: boolean
}

/**
 * Build FFmpeg filter string for a clip's edit operations.
 */
function buildFilters(clip: ClipRow, sourceWidth: number, sourceHeight: number): string[] {
  const filters: string[] = []
  let hasCropRegion = false

  // Crop
  if (clip.cropRegion) {
    try {
      const crop = JSON.parse(clip.cropRegion)
      if (crop.x != null && crop.y != null && crop.width && crop.height) {
        filters.push(`crop=${crop.width}:${crop.height}:${crop.x}:${crop.y}`)
        hasCropRegion = true
      }
    } catch { /* ignore invalid JSON */ }
  }

  // Legacy zoom-only clips: emulate zoom via centered crop when no explicit crop region exists.
  if (!hasCropRegion && clip.zoomPreset && clip.zoomPreset !== 'none') {
    let scale = 1.0
    if (clip.zoomPreset === '1.5x') scale = 1.5
    else if (clip.zoomPreset === '2x') scale = 2.0

    if (scale > 1.0) {
      const cropWidth = Math.round(sourceWidth / scale)
      const cropHeight = Math.round(sourceHeight / scale)
      const cropX = Math.round((sourceWidth - cropWidth) / 2)
      const cropY = Math.round((sourceHeight - cropHeight) / 2)
      filters.push(`crop=${cropWidth}:${cropHeight}:${cropX}:${cropY}`)
      filters.push(`scale=${sourceWidth}:${sourceHeight}`)
    }
  }

  return filters
}

function buildAssetSegment(assetId: string, asset: ReturnType<typeof getAsset>): EditableMediaSegment {
  return {
    id: assetId,
    assetId,
    startMs: asset?.startMs ?? 0,
    endMs: asset?.endMs ?? asset?.durationMs ?? 0,
    audioMode: asset?.audioMode ?? 'inherit',
    cropRegion: asset?.cropRegion ?? null,
    zoomPreset: asset?.zoomPreset ?? null,
  }
}

function flattenAssetSegments(
  assetId: string,
  visitedCompilationAssetIds = new Set<string>()
): EditableMediaSegment[] {
  const asset = getAsset(assetId)
  if (!asset) return []

  if (asset.originType === 'compilation') {
    if (visitedCompilationAssetIds.has(assetId)) {
      throw new Error('Nested compilation loop detected')
    }

    const sequence = getSequenceByAssetId(assetId)
    if (!sequence) {
      throw new Error('Compilation not found')
    }

    const nextVisited = new Set(visitedCompilationAssetIds)
    nextVisited.add(assetId)

    return getSequenceItems(sequence.id).flatMap((item) => {
      const nestedAssetId = item.assetId ?? getAssetByClipId(item.clipId ?? '')?.id
      return nestedAssetId ? flattenAssetSegments(nestedAssetId, nextVisited) : []
    })
  }

  if (asset.originType === 'source') {
    return [
      buildAssetSegment(assetId, {
        ...asset,
        startMs: 0,
        endMs: asset.durationMs,
        audioMode: 'inherit',
        cropRegion: null,
        zoomPreset: null,
      }),
    ]
  }

  return [buildAssetSegment(assetId, asset)]
}

/**
 * Resolve the effective video codec, falling back H.265 → H.264 if needed.
 */
async function resolveCodec(requestedCodec: 'h265' | 'h264'): Promise<{
  codec: string
  codecName: string
  fallback: boolean
}> {
  if (requestedCodec === 'h264') {
    return { codec: 'libx264', codecName: 'h264', fallback: false }
  }

  const h265ok = await isH265Available()
  if (h265ok) {
    return { codec: 'libx265', codecName: 'h265', fallback: false }
  }

  return { codec: 'libx264', codecName: 'h264', fallback: true }
}

/**
 * Build resolution filter based on target setting.
 */
function buildResolutionFilter(
  target: string,
  sourceWidth: number,
  sourceHeight: number
): string | null {
  if (target === 'source' || !target) return null

  if (target === '1080p') {
    // Only downscale 4K → 1080p, don't upscale
    if (sourceHeight > 1080) return 'scale=-2:1080'
    return null
  }

  if (target === '720p') {
    if (sourceHeight > 720) return 'scale=-2:720'
    return null
  }

  // Custom WxH
  const match = target.match(/^(\d+)x(\d+)$/)
  if (match) {
    return `scale=${match[1]}:${match[2]}`
  }

  return null
}

/**
 * Export a single clip to a file.
 */
async function exportClip(
  clip: EditableMediaSegment,
  options: ExportOptions
): Promise<ExportResult> {
  const clipAsset = getAsset(clip.assetId)
  if (!clipAsset) return { success: false, error: 'Asset not found' }

  const sourceAsset = clipAsset.sourceAssetId
    ? getAsset(clipAsset.sourceAssetId)
    : clipAsset
  if (!sourceAsset) return { success: false, error: 'Source asset not found' }

  const effectivePath =
    sourceAsset.storageMode === 'managed_copy' && sourceAsset.managedPath
      ? sourceAsset.managedPath
      : sourceAsset.sourcePath

  if (!existsSync(effectivePath)) {
    return { success: false, error: 'Source file missing' }
  }

  const preset = options.presetId !== 'advanced_custom'
    ? PRESETS[options.presetId]
    : null
  const settings = options.advancedSettings

  const targetRes = settings?.resolution ?? preset?.targetResolution ?? 'source'
  const bitrate = settings?.bitrate ?? preset?.bitrate ?? 24_000
  const requestedCodec = settings?.codec ?? preset?.codec ?? 'h264'
  const fpsMode = settings?.fpsMode ?? preset?.fpsMode ?? 'preserve'

  const { codec, fallback } = await resolveCodec(requestedCodec)

  // Build args
  const ffmpeg = getFfmpegPath()
  const outputDir = getExportsPath()
  const outputName = `${basename(effectivePath, '.mp4')}_${clip.id.slice(0, 8)}.mp4`
  const outputPath = join(outputDir, outputName)

  const args: string[] = []

  // Input seeking (fast seek)
  args.push('-ss', String(clip.startMs / 1000))
  args.push('-i', effectivePath)
  args.push('-to', String((clip.endMs - clip.startMs) / 1000))

  // Video filters
  const filters: string[] = []

  // Edit filters (crop, zoom)
  const editFilters = buildFilters(clip as ClipRow, sourceAsset.width, sourceAsset.height)
  filters.push(...editFilters)

  // Resolution filter
  const resFilter = buildResolutionFilter(targetRes, sourceAsset.width, sourceAsset.height)
  if (resFilter) filters.push(resFilter)

  // FPS cap
  if (fpsMode === 'cap60' && sourceAsset.fps > 60) {
    filters.push('fps=60')
  } else if (fpsMode === 'cap30' && sourceAsset.fps > 30) {
    filters.push('fps=30')
  }

  if (filters.length > 0) {
    args.push('-vf', filters.join(','))
  }

  // Video codec & bitrate
  args.push('-c:v', codec)
  args.push('-b:v', `${bitrate}k`)

  // Audio
  if (clip.audioMode === 'mute') {
    args.push('-an')
  } else {
    args.push('-c:a', 'aac', '-b:a', '192k')
  }

  // MP4 optimizations
  args.push('-movflags', '+faststart')
  args.push('-y', outputPath)

  try {
    await execFileAsync(ffmpeg, args, { timeout: 600_000 })
    return { success: true, outputPath, h265Fallback: fallback }
  } catch (err) {
    return {
      success: false,
      error: formatFFmpegError(err instanceof Error ? err.message : 'Export failed'),
      h265Fallback: fallback,
    }
  }
}

/**
 * Export an asset directly (full duration, no edits).
 */
async function exportAsset(
  assetId: string,
  options: ExportOptions
): Promise<ExportResult> {
  const asset = getAsset(assetId)
  if (!asset) return { success: false, error: 'Asset not found' }

  if (asset.originType === 'compilation') {
    const sequence = getSequenceByAssetId(assetId)
    if (!sequence) return { success: false, error: 'Compilation not found' }
    return exportSequence(sequence.id, options)
  }

  // Imported assets export full duration; derived clip assets reuse their mirrored edit state.
  const virtualClip =
    asset.originType === 'source'
      ? buildAssetSegment(assetId, {
          ...asset,
          startMs: 0,
          endMs: asset.durationMs,
          audioMode: 'inherit',
          cropRegion: null,
          zoomPreset: null,
        })
      : buildAssetSegment(assetId, asset)

  return exportClip(virtualClip, options)
}

/**
 * Export a sequence (merge multiple clips into one file).
 */
async function exportSequence(
  sequenceId: string,
  options: ExportOptions
): Promise<ExportResult> {
  const items = getSequenceItems(sequenceId)
  if (items.length === 0) {
    return { success: false, error: 'Sequence is empty' }
  }

  const outputDir = getExportsPath()
  const tempDir = outputDir
  const concatListPath = join(tempDir, `concat_${randomUUID().slice(0, 8)}.txt`)

  // Export each clip to temp files, then concat
  const tempFiles: string[] = []
  let hadFallback = false

  try {
    for (const item of items) {
      const nestedAssetId = item.assetId ?? getAssetByClipId(item.clipId ?? '')?.id
      if (!nestedAssetId) continue

      const segments = flattenAssetSegments(nestedAssetId)

      for (const segment of segments) {
        const result = await exportClip(segment, {
          ...options,
          sourceType: 'asset',
          sourceId: segment.assetId,
        })

        if (!result.success || !result.outputPath) {
          return { success: false, error: `Failed to export compilation item: ${result.error}` }
        }

        tempFiles.push(result.outputPath)
        if (result.h265Fallback) hadFallback = true
      }
    }

    if (tempFiles.length === 0) {
      return { success: false, error: 'No clips exported' }
    }

    if (tempFiles.length === 1) {
      return { success: true, outputPath: tempFiles[0], h265Fallback: hadFallback }
    }

    // Build concat file
    const concatContent = tempFiles.map((f) => `file '${f}'`).join('\n')
    writeFileSync(concatListPath, concatContent)

    const outputName = `sequence_${sequenceId.slice(0, 8)}_${Date.now()}.mp4`
    const outputPath = join(outputDir, outputName)
    const ffmpeg = getFfmpegPath()

    await execFileAsync(
      ffmpeg,
      [
        '-f', 'concat',
        '-safe', '0',
        '-i', concatListPath,
        '-c', 'copy',
        '-movflags', '+faststart',
        '-y',
        outputPath,
      ],
      { timeout: 600_000 }
    )

    // Clean up temp clip files (keep final merged output)
    for (const f of tempFiles) {
      try { unlinkSync(f) } catch { /* ignore */ }
    }

    return { success: true, outputPath, h265Fallback: hadFallback }
  } finally {
    try { unlinkSync(concatListPath) } catch { /* ignore */ }
  }
}

/**
 * Main export entry point.
 */
export async function runExport(options: ExportOptions): Promise<ExportResult> {
  switch (options.sourceType) {
    case 'clip': {
      const clip = getClip(options.sourceId)
      if (!clip) return { success: false, error: 'Clip not found' }
      return exportClip(clip, options)
    }
    case 'asset':
      return exportAsset(options.sourceId, options)
    case 'sequence':
      return exportSequence(options.sourceId, options)
    default:
      return { success: false, error: 'Invalid source type' }
  }
}
