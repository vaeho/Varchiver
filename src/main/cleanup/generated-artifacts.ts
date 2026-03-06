import { existsSync, readdirSync, statSync, unlinkSync } from 'fs'
import { join } from 'path'
import { getSqlite } from '../db/index'
import { getExportsPath, getProxiesPath, getThumbnailsPath } from '../paths'

const ORPHAN_RETENTION_MS = 24 * 60 * 60 * 1000

function safeDelete(path: string): void {
  try {
    if (existsSync(path)) {
      unlinkSync(path)
    }
  } catch {
    // Ignore cleanup failures.
  }
}

function isInsideRoot(path: string | null | undefined, root: string): path is string {
  return typeof path === 'string' && path.startsWith(root)
}

export function cleanupAssetArtifacts(assetRows: Array<{ thumbnailPath: string | null; proxyPath: string | null }>): void {
  const proxiesRoot = getProxiesPath()
  const thumbnailsRoot = getThumbnailsPath()

  for (const asset of assetRows) {
    if (isInsideRoot(asset.thumbnailPath, thumbnailsRoot)) {
      safeDelete(asset.thumbnailPath)
    }
    if (isInsideRoot(asset.proxyPath, proxiesRoot)) {
      safeDelete(asset.proxyPath)
    }
  }
}

export function cleanupExportsForSources(sourceRefs: Array<{ sourceType: string; sourceId: string }>): void {
  if (sourceRefs.length === 0) return

  const sqlite = getSqlite()
  const exportsRoot = getExportsPath()

  for (const ref of sourceRefs) {
    const rows = sqlite.prepare(`
      SELECT id, output_path AS outputPath
      FROM exports
      WHERE source_type = ? AND source_id = ?
    `).all(ref.sourceType, ref.sourceId) as { id: string; outputPath: string | null }[]

    for (const row of rows) {
      if (isInsideRoot(row.outputPath, exportsRoot)) {
        safeDelete(row.outputPath)
      }
      sqlite.prepare('DELETE FROM exports WHERE id = ?').run(row.id)
    }
  }
}

function cleanupOrphanFilesInDir(dir: string, keepPaths: Set<string>): number {
  let removed = 0

  for (const name of readdirSync(dir)) {
    const fullPath = join(dir, name)
    const stats = statSync(fullPath, { throwIfNoEntry: false })
    if (!stats?.isFile()) continue

    const isTempFile = name.endsWith('.tmp') || name.endsWith('.tmp.mp4') || name.startsWith('concat_')
    const isReferenced = keepPaths.has(fullPath)
    const isExpired = Date.now() - stats.mtimeMs > ORPHAN_RETENTION_MS

    if (!isReferenced && (isTempFile || isExpired)) {
      safeDelete(fullPath)
      removed += 1
    }
  }

  return removed
}

export function sweepGeneratedArtifacts(): { thumbnails: number; proxies: number; exports: number } {
  const sqlite = getSqlite()
  const thumbnailRows = sqlite.prepare('SELECT thumbnail_path AS path FROM assets WHERE thumbnail_path IS NOT NULL').all() as { path: string }[]
  const proxyRows = sqlite.prepare('SELECT proxy_path AS path FROM assets WHERE proxy_path IS NOT NULL').all() as { path: string }[]
  const exportRows = sqlite.prepare('SELECT output_path AS path FROM exports WHERE output_path IS NOT NULL').all() as { path: string }[]

  const thumbnails = cleanupOrphanFilesInDir(getThumbnailsPath(), new Set(thumbnailRows.map((row) => row.path)))
  const proxies = cleanupOrphanFilesInDir(getProxiesPath(), new Set(proxyRows.map((row) => row.path)))
  const exports = cleanupOrphanFilesInDir(getExportsPath(), new Set(exportRows.map((row) => row.path)))

  return { thumbnails, proxies, exports }
}

export function getOutputExists(path: string | null | undefined): boolean {
  return typeof path === 'string' && existsSync(path)
}

export function cleanupAssetArtifactsById(assetIds: string[]): void {
  if (assetIds.length === 0) return

  const proxiesRoot = getProxiesPath()
  const thumbnailsRoot = getThumbnailsPath()

  for (const assetId of assetIds) {
    const proxyPath = join(proxiesRoot, `${assetId}.mp4`)
    const thumbnailPath = join(thumbnailsRoot, `${assetId}.jpg`)
    safeDelete(proxyPath)
    safeDelete(thumbnailPath)
  }
}
