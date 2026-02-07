// Reference integrity checking and relink
// E2-S2.3: Missing-reference detection and relink

import { existsSync } from 'fs'
import { listAssetsByTrip, updateAssetStatus, relinkAsset, type AssetRow } from '../db/assets'

export interface IntegrityReport {
  total: number
  ready: number
  missing: number
  assets: { id: string; sourcePath: string; status: 'ready' | 'missing' }[]
}

export function checkTripIntegrity(tripId: string): IntegrityReport {
  const assets = listAssetsByTrip(tripId)
  const report: IntegrityReport = {
    total: assets.length,
    ready: 0,
    missing: 0,
    assets: [],
  }

  for (const asset of assets) {
    const effectivePath =
      asset.storageMode === 'managed_copy' && asset.managedPath
        ? asset.managedPath
        : asset.sourcePath

    const fileExists = existsSync(effectivePath)

    if (fileExists && asset.status === 'missing') {
      // File came back - restore status
      updateAssetStatus(asset.id, 'ready')
      report.ready++
      report.assets.push({ id: asset.id, sourcePath: asset.sourcePath, status: 'ready' })
    } else if (!fileExists && asset.status !== 'missing') {
      // File went missing
      updateAssetStatus(asset.id, 'missing')
      report.missing++
      report.assets.push({ id: asset.id, sourcePath: asset.sourcePath, status: 'missing' })
    } else if (fileExists) {
      report.ready++
      report.assets.push({ id: asset.id, sourcePath: asset.sourcePath, status: 'ready' })
    } else {
      report.missing++
      report.assets.push({ id: asset.id, sourcePath: asset.sourcePath, status: 'missing' })
    }
  }

  return report
}

export function relinkAssetFile(
  assetId: string,
  newPath: string
): { success: boolean; error?: string } {
  if (!existsSync(newPath)) {
    return { success: false, error: 'File does not exist at new path' }
  }

  const result = relinkAsset(assetId, newPath)
  if (!result) {
    return { success: false, error: 'Asset not found' }
  }

  return { success: true }
}
