// Preload script - exposes safe IPC bridge to renderer
// E1-S1.0-T03: IPC boundaries and security defaults
// E1-S1.1: Trip CRUD + Settings bridge
// E2-S2.1: Import bridge
// E2-S2.2: Thumbnail bridge
// E2-S2.3: Integrity bridge

import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '../shared/types'
import type { AppInfo, WorkerHealthResponse, MediaMetadata } from '../shared/types'

const api = {
  // App info
  getAppInfo: (): Promise<AppInfo> => ipcRenderer.invoke(IPC_CHANNELS.APP_INFO),

  // Worker health
  getWorkerHealth: (): Promise<WorkerHealthResponse> =>
    ipcRenderer.invoke(IPC_CHANNELS.WORKER_HEALTH),

  // FFprobe
  probeFile: (filePath: string): Promise<MediaMetadata> =>
    ipcRenderer.invoke(IPC_CHANNELS.FFPROBE_METADATA, filePath),

  // Trips
  listTrips: (): Promise<unknown[]> => ipcRenderer.invoke(IPC_CHANNELS.TRIP_LIST),
  createTrip: (input: { name: string; date?: string }): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.TRIP_CREATE, input),
  updateTrip: (id: string, input: { name?: string; date?: string }): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.TRIP_UPDATE, id, input),
  deleteTrip: (id: string): Promise<{ success: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.TRIP_DELETE, id),

  // Settings
  getSettings: (): Promise<unknown> => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
  updateSettings: (input: Record<string, unknown>): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET, input),

  // Theme
  getTheme: (): Promise<string> => ipcRenderer.invoke(IPC_CHANNELS.THEME_GET),
  setTheme: (theme: string): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.THEME_SET, theme),

  // Import
  showImportDialog: (): Promise<string[] | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.IMPORT_SHOW_DIALOG),
  importFiles: (
    tripId: string,
    filePaths: string[]
  ): Promise<{
    imported: unknown[]
    skipped: { path: string; reason: string }[]
    errors: { path: string; error: string }[]
  }> => ipcRenderer.invoke(IPC_CHANNELS.IMPORT_FILES, tripId, filePaths),

  // Assets
  listAssets: (tripId: string): Promise<unknown[]> =>
    ipcRenderer.invoke(IPC_CHANNELS.ASSET_LIST, tripId),
  getAsset: (id: string): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.ASSET_GET, id),
  deleteAsset: (id: string): Promise<{ success: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.ASSET_DELETE, id),
  updateAssetKind: (id: string, kind: 'raw' | 'highlight'): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.ASSET_UPDATE_KIND, id, kind),

  // Thumbnails
  generateThumbnail: (
    assetId: string
  ): Promise<{ success: boolean; path?: string; error?: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.THUMBNAIL_GENERATE, assetId),
  getThumbnailPath: (assetId: string): Promise<string | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.THUMBNAIL_GET_PATH, assetId),

  // Proxy
  generateProxy: (
    assetId: string
  ): Promise<{ success: boolean; path?: string; error?: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.PROXY_GENERATE, assetId),
  getProxyPath: (assetId: string): Promise<string | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.PROXY_GET_PATH, assetId),

  // Integrity
  checkIntegrity: (
    tripId: string
  ): Promise<{
    total: number
    ready: number
    missing: number
    assets: { id: string; sourcePath: string; status: string }[]
  }> => ipcRenderer.invoke(IPC_CHANNELS.INTEGRITY_CHECK, tripId),
  relinkAsset: (
    assetId: string
  ): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.INTEGRITY_RELINK, assetId),
}

export type ElectronApi = typeof api

contextBridge.exposeInMainWorld('electron', api)
