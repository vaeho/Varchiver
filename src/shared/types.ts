// Shared types between main and renderer processes

export interface AppInfo {
  name: string
  version: string
  dataPath: string
  platform: NodeJS.Platform
}

// Worker RPC contract types
export type WorkerStatus = 'idle' | 'busy' | 'error'

export interface WorkerHealthResponse {
  status: WorkerStatus
  uptime: number
  timestamp: number
}

export interface RpcRequest<T = unknown> {
  id: string
  method: string
  params?: T
}

export interface RpcResponse<T = unknown> {
  id: string
  result?: T
  error?: RpcError
}

export interface RpcError {
  code: number
  message: string
  data?: unknown
}

// FFprobe metadata types
export interface MediaMetadata {
  filePath: string
  duration: number
  width: number
  height: number
  fps: number
  codec: string
  audioCodec: string | null
  bitrate: number
  fileSize: number
  creationTime: string | null
}

// IPC channel definitions
export const IPC_CHANNELS = {
  APP_INFO: 'app:info',
  DB_READY: 'db:ready',
  WORKER_HEALTH: 'worker:health',
  FFPROBE_METADATA: 'ffprobe:metadata',
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  TRIP_LIST: 'trip:list',
  TRIP_CREATE: 'trip:create',
  TRIP_UPDATE: 'trip:update',
  TRIP_DELETE: 'trip:delete',
  THEME_GET: 'theme:get',
  THEME_SET: 'theme:set',
  // Import
  IMPORT_SHOW_DIALOG: 'import:showDialog',
  IMPORT_FILES: 'import:files',
  // Assets
  ASSET_LIST: 'asset:list',
  ASSET_GET: 'asset:get',
  ASSET_DELETE: 'asset:delete',
  ASSET_UPDATE_KIND: 'asset:updateKind',
  ASSET_UPDATE: 'asset:update',
  ASSET_SYNC_FROM_CLIP: 'asset:syncFromClip',
  // Thumbnails
  THUMBNAIL_GENERATE: 'thumbnail:generate',
  THUMBNAIL_GET_PATH: 'thumbnail:getPath',
  // Clips
  CLIP_CREATE: 'clip:create',
  CLIP_LIST: 'clip:list',
  CLIP_GET: 'clip:get',
  CLIP_UPDATE: 'clip:update',
  CLIP_DELETE: 'clip:delete',
  // Sequences
  SEQUENCE_CREATE: 'sequence:create',
  SEQUENCE_LIST: 'sequence:list',
  SEQUENCE_GET: 'sequence:get',
  SEQUENCE_UPDATE: 'sequence:update',
  SEQUENCE_DELETE: 'sequence:delete',
  SEQUENCE_ITEMS: 'sequence:items',
  SEQUENCE_ADD_ASSET: 'sequence:addAsset',
  SEQUENCE_ADD_CLIP: 'sequence:addClip',
  SEQUENCE_REMOVE_ITEM: 'sequence:removeItem',
  SEQUENCE_REORDER: 'sequence:reorder',
  // YouTube OAuth
  YT_CONNECT: 'yt:connect',
  YT_DISCONNECT: 'yt:disconnect',
  YT_STATUS: 'yt:status',
  YT_CONFIGURE: 'yt:configure',
  YT_SAVE_CREDENTIALS: 'yt:saveCredentials',
  YT_HAS_CREDENTIALS: 'yt:hasCredentials',
  // Upload
  UPLOAD_CREATE_JOB: 'upload:createJob',
  UPLOAD_LIST: 'upload:list',
  UPLOAD_RUN_QUEUE: 'upload:runQueue',
  UPLOAD_CANCEL_QUEUE: 'upload:cancelQueue',
  UPLOAD_VIDEO_STATUS: 'upload:videoStatus',
  // Export
  EXPORT_RUN: 'export:run',
  EXPORT_LIST: 'export:list',
  EXPORT_DELETE: 'export:delete',
  EXPORT_CANCEL_ACTIVE: 'export:cancelActive',
  EXPORT_PRESETS: 'export:presets',
  EXPORT_CHECK_H265: 'export:checkH265',
  // Export cleanup
  EXPORT_CLEANUP: 'export:cleanup',
  EXPORT_CLEANUP_TRIP: 'export:cleanupTrip',
  // Proxy
  PROXY_GENERATE: 'proxy:generate',
  PROXY_GET_PATH: 'proxy:getPath',
  // Integrity
  INTEGRITY_CHECK: 'integrity:check',
  INTEGRITY_RELINK: 'integrity:relink',
  // Updates
  UPDATE_CHECK: 'update:check',
  // Logs
  LOG_EXPORT: 'log:export',
} as const

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
