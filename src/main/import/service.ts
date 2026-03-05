// Import service - handles multi-source import logic
// E2-S2.1: Multi-source import

import { dialog, BrowserWindow } from 'electron'
import { existsSync, statSync, readdirSync, copyFileSync, mkdirSync, realpathSync } from 'fs'
import { join, extname, basename, normalize, resolve } from 'path'
import { randomUUID } from 'crypto'
import { probeFile } from '../ffmpeg/wrapper'
import { getSettings } from '../db/settings-queries'
import { createAsset, listAssetsByTrip, type AssetRow } from '../db/assets'
import { getManagedCopiesPath } from '../paths'

// Supported media extensions
const VIDEO_EXTENSIONS = new Set([
  '.mp4', '.mov', '.avi', '.mkv', '.m4v', '.webm',
  '.mts', '.m2ts', '.ts', '.mpg', '.mpeg', '.wmv',
  '.flv', '.3gp', '.hevc',
])

const MEDIA_EXTENSIONS = new Set([
  ...VIDEO_EXTENSIONS,
])

export interface ImportResult {
  imported: AssetRow[]
  skipped: { path: string; reason: string }[]
  errors: { path: string; error: string }[]
}

function isMediaFile(filePath: string): boolean {
  const ext = extname(filePath).toLowerCase()
  return MEDIA_EXTENSIONS.has(ext)
}

function canonicalizePath(filePath: string): string {
  const resolved = resolve(filePath)
  try {
    const real = typeof realpathSync.native === 'function'
      ? realpathSync.native(resolved)
      : realpathSync(resolved)
    const normalized = normalize(real)
    return process.platform === 'win32' ? normalized.toLowerCase() : normalized
  } catch {
    const normalized = normalize(resolved)
    return process.platform === 'win32' ? normalized.toLowerCase() : normalized
  }
}

function discoverMediaFiles(paths: string[]): { media: string[]; skipped: { path: string; reason: string }[] } {
  const media: string[] = []
  const seen = new Set<string>()
  const skipped: { path: string; reason: string }[] = []

  function processPath(p: string): void {
    if (!existsSync(p)) {
      skipped.push({ path: p, reason: 'File not found' })
      return
    }

    const stat = statSync(p)

    if (stat.isDirectory()) {
      // Recursively scan directories for media files
      try {
        const entries = readdirSync(p, { withFileTypes: true })
        for (const entry of entries) {
          // Skip hidden files/directories
          if (entry.name.startsWith('.')) continue
          processPath(join(p, entry.name))
        }
      } catch (err) {
        skipped.push({ path: p, reason: 'Cannot read directory' })
      }
    } else if (stat.isFile()) {
      if (isMediaFile(p)) {
        const canonical = canonicalizePath(p)
        if (seen.has(canonical)) {
          skipped.push({ path: p, reason: 'Duplicate path in import selection' })
        } else {
          seen.add(canonical)
          media.push(p)
        }
      } else {
        skipped.push({ path: p, reason: `Unsupported format: ${extname(p) || 'no extension'}` })
      }
    }
  }

  for (const p of paths) {
    processPath(p)
  }

  return { media, skipped }
}

function copyToManaged(sourcePath: string, tripId: string): string {
  const managedBase = getManagedCopiesPath()
  const tripDir = join(managedBase, tripId)
  if (!existsSync(tripDir)) {
    mkdirSync(tripDir, { recursive: true })
  }
  // Use UUID prefix to avoid collisions
  const destName = `${randomUUID().slice(0, 8)}_${basename(sourcePath)}`
  const destPath = join(tripDir, destName)
  copyFileSync(sourcePath, destPath)
  return destPath
}

export async function importFiles(
  tripId: string,
  filePaths: string[],
  onProgress?: (current: number, total: number, fileName: string) => void
): Promise<ImportResult> {
  const settings = getSettings()
  const storageMode = settings.defaultStorageMode as 'reference' | 'managed_copy'

  // Discover all media files from the provided paths (files and folders)
  const { media, skipped } = discoverMediaFiles(filePaths)

  const imported: AssetRow[] = []
  const errors: { path: string; error: string }[] = []
  const existingSourcePaths = new Set(
    listAssetsByTrip(tripId).map((asset) => canonicalizePath(asset.sourcePath))
  )

  for (let i = 0; i < media.length; i++) {
    const filePath = media[i]
    const canonicalPath = canonicalizePath(filePath)
    onProgress?.(i + 1, media.length, basename(filePath))

    if (existingSourcePaths.has(canonicalPath)) {
      skipped.push({ path: filePath, reason: 'Already imported in this trip' })
      continue
    }

    try {
      // Probe metadata
      let metadata
      try {
        metadata = await probeFile(filePath)
      } catch {
        // If probe fails, still import but with minimal metadata
        metadata = undefined
      }

      // Handle storage mode
      let managedPath: string | undefined
      if (storageMode === 'managed_copy') {
        managedPath = copyToManaged(filePath, tripId)
      }

      // Create asset record
      const asset = createAsset({
        tripId,
        sourcePath: canonicalPath,
        storageMode,
        managedPath,
        kind: 'raw',
        metadata,
      })

      imported.push(asset)
      existingSourcePaths.add(canonicalPath)
    } catch (err) {
      errors.push({
        path: filePath,
        error: err instanceof Error ? err.message : 'Unknown error',
      })
    }
  }

  return { imported, skipped, errors }
}

export async function showImportDialog(
  parentWindow: BrowserWindow | null
): Promise<string[] | null> {
  const result = await dialog.showOpenDialog(parentWindow || BrowserWindow.getFocusedWindow()!, {
    title: 'Import Media',
    properties: ['openFile', 'openDirectory', 'multiSelections'],
    filters: [
      {
        name: 'Video Files',
        extensions: [...VIDEO_EXTENSIONS].map((e) => e.slice(1)), // Remove leading dot
      },
      { name: 'All Files', extensions: ['*'] },
    ],
  })

  if (result.canceled || result.filePaths.length === 0) {
    return null
  }

  return result.filePaths
}
