// Log export utility for bug reporting
// E6-S6.2-T06: In-app log export

import { app, BrowserWindow, dialog } from 'electron'
import { writeFileSync, readFileSync, existsSync, readdirSync } from 'fs'
import { join } from 'path'
import { release } from 'os'
import { getAppDataPath } from './paths'
import { getDatabase } from './db/index'
import { trips, assets, clips, exports_, uploadJobs } from './db/schema'

/**
 * Collect app logs and system info into a single file for bug reporting.
 */
export async function exportLogs(): Promise<{
  success: boolean
  path?: string
  error?: string
}> {
  const win = BrowserWindow.getFocusedWindow()
  if (!win) return { success: false, error: 'No focused window' }

  const result = await dialog.showSaveDialog(win, {
    title: 'Export Logs',
    defaultPath: `varchiver-logs-${new Date().toISOString().split('T')[0]}.txt`,
    filters: [{ name: 'Text Files', extensions: ['txt'] }],
  })

  if (result.canceled || !result.filePath) {
    return { success: false, error: 'Cancelled' }
  }

  const lines: string[] = []

  // System info
  lines.push('=== Varchiver Log Export ===')
  lines.push(`Date: ${new Date().toISOString()}`)
  lines.push(`App Version: ${app.getVersion()}`)
  lines.push(`Electron: ${process.versions.electron}`)
  lines.push(`Chrome: ${process.versions.chrome}`)
  lines.push(`Node: ${process.versions.node}`)
  lines.push(`Platform: ${process.platform} ${process.arch}`)
  lines.push(`OS: ${release()}`)
  lines.push(`App Data: ${getAppDataPath()}`)
  lines.push('')

  // Collect any log files from the app data directory
  const appData = getAppDataPath()
  try {
    const files = readdirSync(appData)
    for (const file of files) {
      if (file.endsWith('.log') || file === 'crash-report.txt') {
        const logPath = join(appData, file)
        if (existsSync(logPath)) {
          lines.push(`=== ${file} ===`)
          try {
            const content = readFileSync(logPath, 'utf-8')
            lines.push(content.slice(0, 10000)) // Limit per file
            lines.push('')
          } catch {
            lines.push('[Could not read file]')
            lines.push('')
          }
        }
      }
    }
  } catch {
    lines.push('[Could not list app data directory]')
  }

  // DB stats
  try {
    const db = getDatabase()

    const tripCount = db.select().from(trips).all().length
    const assetCount = db.select().from(assets).all().length
    const clipCount = db.select().from(clips).all().length
    const exportCount = db.select().from(exports_).all().length
    const uploadCount = db.select().from(uploadJobs).all().length

    lines.push('=== Database Stats ===')
    lines.push(`Trips: ${tripCount}`)
    lines.push(`Assets: ${assetCount}`)
    lines.push(`Clips: ${clipCount}`)
    lines.push(`Exports: ${exportCount}`)
    lines.push(`Upload Jobs: ${uploadCount}`)
    lines.push('')
  } catch {
    lines.push('[Could not read database stats]')
  }

  try {
    writeFileSync(result.filePath, lines.join('\n'), 'utf-8')
    return { success: true, path: result.filePath }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to write log file',
    }
  }
}
