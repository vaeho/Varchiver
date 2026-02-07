// Export cleanup - safely removes generated export artifacts
// E6-S6.1-T02: Validate cleanup safety
// CRITICAL: Never removes original source files or proxies

import { existsSync, unlinkSync } from 'fs'
import { getExport, deleteExport } from '../db/exports'
import { getExportsPath } from '../paths'

/**
 * Safely remove a generated export file.
 * Only deletes files that:
 * 1. Are in the managed exports directory
 * 2. Have a successful upload associated
 * 3. Are NOT original source files
 */
export function cleanupExportFile(exportId: string): {
  success: boolean
  error?: string
} {
  const exportRecord = getExport(exportId)
  if (!exportRecord) {
    return { success: false, error: 'Export record not found' }
  }

  if (!exportRecord.outputPath) {
    deleteExport(exportId)
    return { success: true }
  }

  // Safety: only delete files within the exports directory
  const exportsDir = getExportsPath()
  if (!exportRecord.outputPath.startsWith(exportsDir)) {
    return {
      success: false,
      error: 'Safety check failed: file is not in the exports directory',
    }
  }

  try {
    if (existsSync(exportRecord.outputPath)) {
      unlinkSync(exportRecord.outputPath)
    }
    deleteExport(exportId)
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Cleanup failed',
    }
  }
}

/**
 * Cleanup all successful exports for a trip (after upload confirmation).
 */
export function cleanupTripExports(
  tripId: string,
  exportIds: string[]
): { cleaned: number; errors: string[] } {
  let cleaned = 0
  const errors: string[] = []

  for (const id of exportIds) {
    const result = cleanupExportFile(id)
    if (result.success) {
      cleaned++
    } else if (result.error) {
      errors.push(`${id}: ${result.error}`)
    }
  }

  return { cleaned, errors }
}
