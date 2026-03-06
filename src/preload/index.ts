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
  updateAsset: (id: string, values: Record<string, unknown>): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.ASSET_UPDATE, id, values),
  syncAssetFromClip: (clipId: string): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.ASSET_SYNC_FROM_CLIP, clipId),

  // Clips
  createClip: (input: {
    assetId: string
    startMs: number
    endMs: number
    audioMode?: string
    cropRegion?: string
    zoomPreset?: string
  }): Promise<unknown> => ipcRenderer.invoke(IPC_CHANNELS.CLIP_CREATE, input),
  listClips: (assetId: string): Promise<unknown[]> =>
    ipcRenderer.invoke(IPC_CHANNELS.CLIP_LIST, assetId),
  getClip: (id: string): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.CLIP_GET, id),
  updateClip: (id: string, values: Record<string, unknown>): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.CLIP_UPDATE, id, values),
  deleteClip: (id: string): Promise<{ success: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.CLIP_DELETE, id),

  // Sequences
  createSequence: (tripId: string, name: string): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEQUENCE_CREATE, tripId, name),
  listSequences: (tripId: string): Promise<unknown[]> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEQUENCE_LIST, tripId),
  getSequence: (id: string): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEQUENCE_GET, id),
  updateSequence: (id: string, name: string): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEQUENCE_UPDATE, id, name),
  deleteSequence: (id: string): Promise<{ success: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEQUENCE_DELETE, id),
  getSequenceItems: (sequenceId: string): Promise<unknown[]> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEQUENCE_ITEMS, sequenceId),
  addAssetToSequence: (sequenceId: string, assetId: string): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEQUENCE_ADD_ASSET, sequenceId, assetId),
  addClipToSequence: (sequenceId: string, clipId: string): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEQUENCE_ADD_CLIP, sequenceId, clipId),
  removeSequenceItem: (itemId: string): Promise<{ success: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEQUENCE_REMOVE_ITEM, itemId),
  reorderSequence: (sequenceId: string, itemIds: string[]): Promise<{ success: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEQUENCE_REORDER, sequenceId, itemIds),

  // YouTube OAuth
  ytConfigure: (clientId: string, clientSecret: string): Promise<{ success: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.YT_CONFIGURE, clientId, clientSecret),
  ytConnect: (): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.YT_CONNECT),
  ytDisconnect: (): Promise<{ success: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.YT_DISCONNECT),
  ytStatus: (): Promise<{ connected: boolean; email?: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.YT_STATUS),
  ytSaveCredentials: (
    clientId: string,
    clientSecret: string
  ): Promise<{ success: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.YT_SAVE_CREDENTIALS, clientId, clientSecret),
  ytHasCredentials: (): Promise<{ configured: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.YT_HAS_CREDENTIALS),

  // Upload
  createUploadJob: (input: {
    exportId: string
    title: string
    description: string
    visibility: 'unlisted' | 'private' | 'public'
    forceReupload?: boolean
  }): Promise<{
    job: {
      id: string
      exportId: string
      provider: string
      visibility: 'unlisted' | 'private' | 'public'
      title: string | null
      description: string | null
      youtubeVideoId: string | null
      youtubePlaylistId: string | null
      uploadSessionUrl: string | null
      status: 'queued' | 'running' | 'success' | 'failed' | 'paused' | 'skipped'
      skipReason: string | null
      retryCount: number
      errorCode: string | null
      errorMessage: string | null
      keepGeneratedFile: boolean | null
      createdAt: string
    }
    queueState: 'created' | 'requeued' | 'already_running' | 'already_uploaded'
  }> => ipcRenderer.invoke(IPC_CHANNELS.UPLOAD_CREATE_JOB, input),
  listUploads: (tripId: string): Promise<unknown[]> =>
    ipcRenderer.invoke(IPC_CHANNELS.UPLOAD_LIST, tripId),
  getUploadVideoStatuses: (
    videoIds: string[]
  ): Promise<Array<{
    videoId: string
    uploadStatus: string | null
    processingStatus: string | null
    rejectionReason: string | null
    failureReason: string | null
  }>> => ipcRenderer.invoke(IPC_CHANNELS.UPLOAD_VIDEO_STATUS, videoIds),
  runUploadQueue: (
    tripId: string,
    tripName: string,
    tripDate: string | null
  ): Promise<{
    uploaded: {
      jobId: string
      exportId: string
      videoId: string
      title: string
      playlistStatus: 'added' | 'not_requested' | 'failed'
      warning?: string
    }[]
    failed: { jobId: string; exportId: string; title: string; error: string; retryCount: number }[]
    skipped: { jobId: string; exportId: string; title: string; reason: string }[]
  }> => ipcRenderer.invoke(IPC_CHANNELS.UPLOAD_RUN_QUEUE, tripId, tripName, tripDate),
  cancelUploadQueue: (tripId: string): Promise<{ cancelled: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.UPLOAD_CANCEL_QUEUE, tripId),

  // Export
  getExportPresets: (): Promise<unknown> =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPORT_PRESETS),
  checkH265: (): Promise<boolean> =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPORT_CHECK_H265),
  runExport: (
    tripId: string,
    options: {
      sourceType: string
      sourceId: string
      presetId: string
      exportId?: string
      advancedSettings?: unknown
    }
  ): Promise<{
    success: boolean
    outputPath?: string
    error?: string
    h265Fallback?: boolean
    exportId?: string
  }> => ipcRenderer.invoke(IPC_CHANNELS.EXPORT_RUN, tripId, options),
  listExports: (tripId: string): Promise<unknown[]> =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPORT_LIST, tripId),
  deleteExport: (id: string): Promise<{ success: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPORT_DELETE, id),
  cancelActiveExports: (): Promise<{ cancelled: number }> =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPORT_CANCEL_ACTIVE),

  // Export cleanup
  cleanupExport: (
    exportId: string
  ): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPORT_CLEANUP, exportId),
  cleanupTripExports: (
    tripId: string,
    exportIds: string[]
  ): Promise<{ cleaned: number; errors: string[] }> =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPORT_CLEANUP_TRIP, tripId, exportIds),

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

  // Updates
  checkForUpdates: (): Promise<{ available: boolean; version?: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.UPDATE_CHECK),

  // Log export
  exportLogs: (): Promise<{ success: boolean; path?: string; error?: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.LOG_EXPORT),
}

export type ElectronApi = typeof api

contextBridge.exposeInMainWorld('electron', api)
