// IPC handler registration for main process
// E1-S1.0-T03: Main/renderer IPC boundaries and security defaults
// E1-S1.1-T01: Trip CRUD handlers
// E1-S1.2: Settings handlers
// E2-S2.1: Import handlers
// E2-S2.2: Thumbnail and proxy handlers
// E2-S2.3: Integrity handlers
// E3-S3.1: Clip editing handlers
// E3-S3.2: Sequence handlers
// E4-S4.1: Export handlers
// E5-S5.1: YouTube OAuth handlers
// E5-S5.2/S5.3: Upload handlers

import { ipcMain, app, BrowserWindow } from 'electron'
import { IPC_CHANNELS, type AppInfo } from '../shared/types'
import { callWorker, isWorkerRunning } from './worker/manager'
import { probeFile } from './ffmpeg/wrapper'
import { generateThumbnailAtPercent } from './ffmpeg/thumbnails'
import { getAppDataPath, getExportsPath, getThumbnailsPath } from './paths'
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
  listAssetViewsByTrip,
  getAsset,
  getAssetView,
  deleteAsset,
  updateAsset,
  updateProxyStatus,
  syncDerivedAssetForClip,
} from './db/assets'
import { generateProxy } from './ffmpeg/proxy'
import {
  createClip,
  listClipsByAsset,
  getClip,
  updateClip,
  deleteClip,
  type CreateClipInput,
} from './db/clips'
import {
  addAssetToSequence,
  createSequence,
  listSequencesByTrip,
  getSequence,
  updateSequence,
  deleteSequence,
  getSequenceItems,
  addClipToSequence,
  removeSequenceItem,
  reorderSequenceItems,
} from './db/sequences'
import {
  createExport,
  listExportsByTrip,
  updateExportStatus,
  updateExportMetadata,
  updateExportProgress,
} from './db/exports'
import { runExport, cancelActiveExports, type ExportOptions } from './export/service'
import { PRESETS, isH265Available } from './export/presets'
import {
  startOAuthFlow,
  disconnectAccount,
  isConnected,
  configureOAuth,
  storeCredentials,
  hasCredentials,
} from './youtube/oauth'
import {
  createUploadJob,
  listUploadJobs,
  runUploadQueue,
  cancelUploadQueue,
} from './youtube/queue'
import { getVideoProcessingStatuses } from './youtube/api'
import { cleanupExportFile, cleanupTripExports } from './export/cleanup'
import { checkForUpdates } from './updater'
import { exportLogs } from './log-export'
import { showImportDialog, importFiles } from './import/service'
import { checkTripIntegrity, relinkAssetFile } from './import/integrity'
import { join, extname } from 'path'
import { existsSync, unlinkSync } from 'fs'

function getRequestedExportMetadata(options: ExportOptions): {
  resolution: string | null
  bitrateKbps: number | null
  videoCodec: string | null
  audioCodec: string | null
  fps: number | null
} {
  if (options.presetId === 'source_original') {
    return {
      resolution: 'source',
      bitrateKbps: null,
      videoCodec: 'source',
      audioCodec: 'source',
      fps: null,
    }
  }

  if (options.presetId === 'advanced_custom' && options.advancedSettings) {
    return {
      resolution: options.advancedSettings.resolution || null,
      bitrateKbps: options.advancedSettings.bitrate ?? null,
      videoCodec: options.advancedSettings.codec || null,
      audioCodec: 'aac',
      fps: options.advancedSettings.fpsMode === 'cap60'
        ? 60
        : options.advancedSettings.fpsMode === 'cap30'
          ? 30
          : null,
    }
  }

  const preset = PRESETS[options.presetId]
  return {
    resolution: preset?.targetResolution || null,
    bitrateKbps: preset?.bitrate ?? null,
    videoCodec: preset?.codec || null,
    audioCodec: 'aac',
    fps: preset?.fpsMode === 'cap60' ? 60 : null,
  }
}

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
    return listAssetViewsByTrip(tripId)
  })

  ipcMain.handle(IPC_CHANNELS.ASSET_GET, (_event, id: string) => {
    return getAssetView(id)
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

  ipcMain.handle(
    IPC_CHANNELS.ASSET_UPDATE,
    (_event, id: string, values: Record<string, unknown>) => {
      return updateAsset(id, values)
    }
  )

  ipcMain.handle(IPC_CHANNELS.ASSET_SYNC_FROM_CLIP, (_event, clipId: string) => {
    return syncDerivedAssetForClip(clipId)
  })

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

  // Clips
  ipcMain.handle(
    IPC_CHANNELS.CLIP_CREATE,
    (_event, input: CreateClipInput) => {
      return createClip(input)
    }
  )

  ipcMain.handle(IPC_CHANNELS.CLIP_LIST, (_event, assetId: string) => {
    return listClipsByAsset(assetId)
  })

  ipcMain.handle(IPC_CHANNELS.CLIP_GET, (_event, id: string) => {
    return getClip(id)
  })

  ipcMain.handle(
    IPC_CHANNELS.CLIP_UPDATE,
    (_event, id: string, values: Record<string, unknown>) => {
      return updateClip(id, values)
    }
  )

  ipcMain.handle(IPC_CHANNELS.CLIP_DELETE, (_event, id: string) => {
    deleteClip(id)
    return { success: true }
  })

  // Sequences
  ipcMain.handle(
    IPC_CHANNELS.SEQUENCE_CREATE,
    (_event, tripId: string, name: string) => {
      return createSequence(tripId, name)
    }
  )

  ipcMain.handle(IPC_CHANNELS.SEQUENCE_LIST, (_event, tripId: string) => {
    return listSequencesByTrip(tripId)
  })

  ipcMain.handle(IPC_CHANNELS.SEQUENCE_GET, (_event, id: string) => {
    return getSequence(id)
  })

  ipcMain.handle(
    IPC_CHANNELS.SEQUENCE_UPDATE,
    (_event, id: string, name: string) => {
      return updateSequence(id, name)
    }
  )

  ipcMain.handle(IPC_CHANNELS.SEQUENCE_DELETE, (_event, id: string) => {
    deleteSequence(id)
    return { success: true }
  })

  ipcMain.handle(IPC_CHANNELS.SEQUENCE_ITEMS, (_event, sequenceId: string) => {
    return getSequenceItems(sequenceId)
  })

  ipcMain.handle(
    IPC_CHANNELS.SEQUENCE_ADD_ASSET,
    (_event, sequenceId: string, assetId: string) => {
      return addAssetToSequence(sequenceId, assetId)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.SEQUENCE_ADD_CLIP,
    (_event, sequenceId: string, clipId: string) => {
      return addClipToSequence(sequenceId, clipId)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.SEQUENCE_REMOVE_ITEM,
    (_event, itemId: string) => {
      removeSequenceItem(itemId)
      return { success: true }
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.SEQUENCE_REORDER,
    (_event, sequenceId: string, itemIds: string[]) => {
      reorderSequenceItems(sequenceId, itemIds)
      return { success: true }
    }
  )

  // YouTube OAuth
  ipcMain.handle(IPC_CHANNELS.YT_CONFIGURE, (_event, clientId: string, clientSecret: string) => {
    configureOAuth(clientId, clientSecret)
    return { success: true }
  })

  ipcMain.handle(IPC_CHANNELS.YT_CONNECT, async () => {
    try {
      await startOAuthFlow()
      return { success: true }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'OAuth failed' }
    }
  })

  ipcMain.handle(IPC_CHANNELS.YT_DISCONNECT, async () => {
    await disconnectAccount()
    return { success: true }
  })

  ipcMain.handle(IPC_CHANNELS.YT_STATUS, async () => {
    return isConnected()
  })

  ipcMain.handle(
    IPC_CHANNELS.YT_SAVE_CREDENTIALS,
    (_event, clientId: string, clientSecret: string) => {
      storeCredentials(clientId, clientSecret)
      return { success: true }
    }
  )

  ipcMain.handle(IPC_CHANNELS.YT_HAS_CREDENTIALS, () => {
    return { configured: hasCredentials() }
  })

  // Upload
  ipcMain.handle(
    IPC_CHANNELS.UPLOAD_CREATE_JOB,
    (_event, input: {
      exportId: string
      title: string
      description: string
      visibility: 'unlisted' | 'private' | 'public'
    }) => {
      return createUploadJob(input)
    }
  )

  ipcMain.handle(IPC_CHANNELS.UPLOAD_LIST, (_event, tripId: string) => {
    return listUploadJobs(tripId)
  })

  ipcMain.handle(
    IPC_CHANNELS.UPLOAD_RUN_QUEUE,
    async (
      _event,
      tripId: string,
      _tripName: string,
      _tripDate: string | null
    ) => {
      return runUploadQueue(tripId)
    }
  )

  ipcMain.handle(IPC_CHANNELS.UPLOAD_CANCEL_QUEUE, (_event, tripId: string) => {
    return { cancelled: cancelUploadQueue(tripId) }
  })

  ipcMain.handle(IPC_CHANNELS.UPLOAD_VIDEO_STATUS, (_event, videoIds: string[]) => {
    return getVideoProcessingStatuses(videoIds)
  })

  // Export
  ipcMain.handle(IPC_CHANNELS.EXPORT_PRESETS, () => {
    return PRESETS
  })

  ipcMain.handle(IPC_CHANNELS.EXPORT_CHECK_H265, async () => {
    return isH265Available()
  })

  ipcMain.handle(
    IPC_CHANNELS.EXPORT_RUN,
    async (
      _event,
      tripId: string,
      options: ExportOptions & { exportId?: string }
    ) => {
      const requestedMetadata = getRequestedExportMetadata(options)
      // Create export record
      const exportRecord = createExport({
        id: options.exportId,
        tripId,
        sourceType: options.sourceType,
        sourceId: options.sourceId,
        presetId: options.presetId,
        resolution: requestedMetadata.resolution || undefined,
        videoCodec: requestedMetadata.videoCodec || undefined,
        audioCodec: requestedMetadata.audioCodec || undefined,
        bitrateKbps: requestedMetadata.bitrateKbps || undefined,
        fps: requestedMetadata.fps || undefined,
      })

      updateExportStatus(exportRecord.id, 'running')
      updateExportProgress(exportRecord.id, 0)

      try {
        if (options.presetId === 'source_original' && options.sourceType === 'asset') {
          const asset = getAsset(options.sourceId)
          if (!asset) {
            updateExportStatus(exportRecord.id, 'failed', undefined, 'Asset not found')
            return { success: false, error: 'Asset not found', exportId: exportRecord.id }
          }

          if (asset.originType !== 'source') {
            updateExportStatus(
              exportRecord.id,
              'failed',
              undefined,
              'Only untouched source assets can upload without export.'
            )
            return {
              success: false,
              error: 'Only untouched source assets can upload without export.',
              exportId: exportRecord.id,
            }
          }

          const sourcePath =
            asset.storageMode === 'managed_copy' && asset.managedPath
              ? asset.managedPath
              : asset.sourcePath

          if (!existsSync(sourcePath)) {
            updateExportStatus(exportRecord.id, 'failed', undefined, 'Source file missing')
            return { success: false, error: 'Source file missing', exportId: exportRecord.id }
          }

          updateExportProgress(exportRecord.id, 100)
          updateExportStatus(exportRecord.id, 'success', sourcePath)
          return { success: true, outputPath: sourcePath, exportId: exportRecord.id }
        }

        const result = await runExport(exportRecord.id, options, (progress) => {
          updateExportProgress(exportRecord.id, progress)
        })
        if (result.success && result.outputPath && existsSync(result.outputPath)) {
          if (options.presetId !== 'source_original') {
            try {
              await probeFile(result.outputPath)
            } catch {
              if (result.outputPath.startsWith(getExportsPath()) && existsSync(result.outputPath)) {
                try {
                  unlinkSync(result.outputPath)
                } catch {
                  // Ignore cleanup failure for invalid output.
                }
              }
              updateExportProgress(exportRecord.id, 0)
              updateExportStatus(exportRecord.id, 'failed', undefined, 'Export output file is invalid.')
              return { success: false, error: 'Export output file is invalid.', exportId: exportRecord.id }
            }
          }

          if (result.h265Fallback && requestedMetadata.videoCodec === 'h265') {
            updateExportMetadata(exportRecord.id, {
              videoCodec: 'h264',
            })
          }
          updateExportProgress(exportRecord.id, 100)
          updateExportStatus(exportRecord.id, 'success', result.outputPath)
        } else {
          updateExportProgress(exportRecord.id, 0)
          updateExportStatus(
            exportRecord.id,
            'failed',
            undefined,
            result.error || 'Export output file was not created.'
          )
        }
        return { ...result, exportId: exportRecord.id }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Export failed'
        updateExportProgress(exportRecord.id, 0)
        updateExportStatus(exportRecord.id, 'failed', undefined, msg)
        return { success: false, error: msg, exportId: exportRecord.id }
      }
    }
  )

  ipcMain.handle(IPC_CHANNELS.EXPORT_LIST, (_event, tripId: string) => {
    return listExportsByTrip(tripId)
  })

  ipcMain.handle(IPC_CHANNELS.EXPORT_DELETE, (_event, id: string) => {
    return cleanupExportFile(id)
  })

  ipcMain.handle(IPC_CHANNELS.EXPORT_CANCEL_ACTIVE, () => {
    return { cancelled: cancelActiveExports() }
  })

  // Export cleanup
  ipcMain.handle(IPC_CHANNELS.EXPORT_CLEANUP, (_event, exportId: string) => {
    return cleanupExportFile(exportId)
  })

  ipcMain.handle(
    IPC_CHANNELS.EXPORT_CLEANUP_TRIP,
    (_event, tripId: string, exportIds: string[]) => {
      return cleanupTripExports(tripId, exportIds)
    }
  )

  // Proxy generation (lazy, on first preview)
  ipcMain.handle(IPC_CHANNELS.PROXY_GENERATE, async (_event, assetId: string) => {
    const asset = getAsset(assetId)
    if (!asset) return { success: false, error: 'Asset not found' }

    const effectivePath =
      asset.storageMode === 'managed_copy' && asset.managedPath
        ? asset.managedPath
        : asset.sourcePath

    updateProxyStatus(assetId, 'generating')

    try {
      const proxyPath = await generateProxy(effectivePath, assetId)
      updateProxyStatus(assetId, 'ready', proxyPath)
      return { success: true, path: proxyPath }
    } catch (err) {
      updateProxyStatus(assetId, 'error', null)
      const sourceExists = existsSync(effectivePath)
      const detail = err instanceof Error ? err.message : 'Proxy generation failed'
      const message = sourceExists
        ? 'Failed to generate preview proxy. Please retry.'
        : 'Source file missing and no valid preview proxy is available'

      console.error(`[Proxy] Failed to generate preview for asset ${assetId}: ${detail}`)
      return {
        success: false,
        error: message,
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

  // Updates
  ipcMain.handle(IPC_CHANNELS.UPDATE_CHECK, async () => {
    return checkForUpdates()
  })

  // Log export
  ipcMain.handle(IPC_CHANNELS.LOG_EXPORT, async () => {
    return exportLogs()
  })
}
