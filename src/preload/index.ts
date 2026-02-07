// Preload script - exposes safe IPC bridge to renderer
// E1-S1.0-T03: IPC boundaries and security defaults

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
}

export type ElectronApi = typeof api

contextBridge.exposeInMainWorld('electron', api)
