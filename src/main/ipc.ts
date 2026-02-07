// IPC handler registration for main process
// E1-S1.0-T03: Main/renderer IPC boundaries and security defaults
// E1-S1.1-T01: Trip CRUD handlers
// E1-S1.2: Settings handlers
// E2-S2.1: Import handlers
// E2-S2.2: Thumbnail and proxy handlers
// E2-S2.3: Integrity handlers

import { ipcMain, app, BrowserWindow } from 'electron'
import { IPC_CHANNELS, type AppInfo } from '../shared/types'
import { callWorker, isWorkerRunning } from './worker/manager'
import { probeFile } from './ffmpeg/wrapper'
import { generateThumbnailAtPercent } from './ffmpeg/thumbnails'
import { getAppDataPath, getThumbnailsPath } from './paths'
import {
  createTrip,
  listTrips,
  updateTrip,
  deleteTrip,
  type CreateTripInput,
  type UpdateTripInput,
} from './db/trips'
import { getSettings, updateSettings, type SettingsUpdate } from './db/settings-queries'
import {
  listAssetsByTrip,
  getAsset,
  deleteAsset,
  updateAsset,
  updateProxyStatus,
} from './db/assets'
import { generateProxy } from './ffmpeg/proxy'
import { showImportDialog, importFiles } from './import/service'
import { checkTripIntegrity, relinkAssetFile } from './import/integrity'
import { join, extname } from 'path'
import { existsSync } from 'fs'

export function registerIpcHandlers(): void {
  // App info
  ipcMain.handle(IPC_CHANNELS.APP_INFO, (): AppInfo => ({
    name: app.getName(),
    version: app.getVersion(),
    dataPath: getAppDataPath(),
    platform: process.platform,
  }))

  // Worker health check
  ipcMain.handle(IPC_CHANNELS.WORKER_HEALTH, async () => {
    if (!isWorkerRunning()) {
      return { status: 'error', uptime: 0, timestamp: Date.now() }
    }
    return callWorker('health.check', undefined)
  })

  // FFprobe metadata
  ipcMain.handle(IPC_CHANNELS.FFPROBE_METADATA, async (_event, filePath: string) => {
    return probeFile(filePath)
  })

  // Trip CRUD
  ipcMain.handle(IPC_CHANNELS.TRIP_LIST, () => {
    return listTrips()
  })

  ipcMain.handle(IPC_CHANNELS.TRIP_CREATE, (_event, input: CreateTripInput) => {
    return createTrip(input)
  })

  ipcMain.handle(IPC_CHANNELS.TRIP_UPDATE, (_event, id: string, input: UpdateTripInput) => {
    return updateTrip(id, input)
  })

  ipcMain.handle(IPC_CHANNELS.TRIP_DELETE, (_event, id: string) => {
    deleteTrip(id)
    return { success: true }
  })

  // Settings
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, () => {
    return getSettings()
  })

  ipcMain.handle(IPC_CHANNELS.SETTINGS_SET, (_event, input: SettingsUpdate) => {
    return updateSettings(input)
  })

  // Theme
  ipcMain.handle(IPC_CHANNELS.THEME_GET, () => {
    const settings = getSettings()
    return settings.theme
  })

  ipcMain.handle(IPC_CHANNELS.THEME_SET, (_event, theme: string) => {
    return updateSettings({ theme: theme as 'dark' | 'light' | 'system' })
  })

  // Import
  ipcMain.handle(IPC_CHANNELS.IMPORT_SHOW_DIALOG, async () => {
    const win = BrowserWindow.getFocusedWindow()
    return showImportDialog(win)
  })

  ipcMain.handle(
    IPC_CHANNELS.IMPORT_FILES,
    async (_event, tripId: string, filePaths: string[]) => {
      return importFiles(tripId, filePaths)
    }
  )

  // Assets
  ipcMain.handle(IPC_CHANNELS.ASSET_LIST, (_event, tripId: string) => {
    return listAssetsByTrip(tripId)
  })

  ipcMain.handle(IPC_CHANNELS.ASSET_GET, (_event, id: string) => {
    return getAsset(id)
  })

  ipcMain.handle(IPC_CHANNELS.ASSET_DELETE, (_event, id: string) => {
    deleteAsset(id)
    return { success: true }
  })

  ipcMain.handle(
    IPC_CHANNELS.ASSET_UPDATE_KIND,
    (_event, id: string, kind: 'raw' | 'highlight') => {
      return updateAsset(id, { kind })
    }
  )

  // Thumbnails
  ipcMain.handle(
    IPC_CHANNELS.THUMBNAIL_GENERATE,
    async (_event, assetId: string) => {
      const asset = getAsset(assetId)
      if (!asset) return { success: false, error: 'Asset not found' }

      const effectivePath =
        asset.storageMode === 'managed_copy' && asset.managedPath
          ? asset.managedPath
          : asset.sourcePath

      if (!existsSync(effectivePath)) {
        return { success: false, error: 'Source file missing' }
      }

      try {
        const thumbPath = await generateThumbnailAtPercent(
          effectivePath,
          assetId,
          asset.durationMs,
          10
        )
        updateAsset(assetId, { thumbnailPath: thumbPath })
        return { success: true, path: thumbPath }
      } catch (err) {
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Thumbnail generation failed',
        }
      }
    }
  )

  ipcMain.handle(IPC_CHANNELS.THUMBNAIL_GET_PATH, (_event, assetId: string) => {
    const thumbPath = join(getThumbnailsPath(), `${assetId}.jpg`)
    return existsSync(thumbPath) ? thumbPath : null
  })

  // Proxy generation (lazy, on first preview)
  ipcMain.handle(IPC_CHANNELS.PROXY_GENERATE, async (_event, assetId: string) => {
    const asset = getAsset(assetId)
    if (!asset) return { success: false, error: 'Asset not found' }

    // Already has proxy
    if (asset.proxyStatus === 'ready' && asset.proxyPath && existsSync(asset.proxyPath)) {
      return { success: true, path: asset.proxyPath }
    }

    const effectivePath =
      asset.storageMode === 'managed_copy' && asset.managedPath
        ? asset.managedPath
        : asset.sourcePath

    if (!existsSync(effectivePath)) {
      return { success: false, error: 'Source file missing' }
    }

    updateProxyStatus(assetId, 'generating')

    try {
      const proxyPath = await generateProxy(effectivePath, assetId)
      updateProxyStatus(assetId, 'ready', proxyPath)
      return { success: true, path: proxyPath }
    } catch (err) {
      updateProxyStatus(assetId, 'error')
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Proxy generation failed',
      }
    }
  })

  ipcMain.handle(IPC_CHANNELS.PROXY_GET_PATH, (_event, assetId: string) => {
    const asset = getAsset(assetId)
    if (!asset || asset.proxyStatus !== 'ready' || !asset.proxyPath) return null
    return existsSync(asset.proxyPath) ? asset.proxyPath : null
  })

  // Integrity
  ipcMain.handle(IPC_CHANNELS.INTEGRITY_CHECK, (_event, tripId: string) => {
    return checkTripIntegrity(tripId)
  })

  ipcMain.handle(
    IPC_CHANNELS.INTEGRITY_RELINK,
    async (_event, assetId: string) => {
      const win = BrowserWindow.getFocusedWindow()
      const result = await import('electron').then((e) =>
        e.dialog.showOpenDialog(win!, {
          title: 'Relink Asset',
          properties: ['openFile'],
          filters: [{ name: 'Video Files', extensions: ['mp4', 'mov', 'avi', 'mkv', 'm4v', 'webm', 'mts', 'm2ts'] }],
        })
      )

      if (result.canceled || result.filePaths.length === 0) {
        return { success: false, error: 'Cancelled' }
      }

      return relinkAssetFile(assetId, result.filePaths[0])
    }
  )
}
