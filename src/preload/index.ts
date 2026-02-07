// Preload script - exposes safe IPC bridge to renderer
// E1-S1.0-T03: IPC boundaries and security defaults
// E1-S1.1: Trip CRUD + Settings bridge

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
}

export type ElectronApi = typeof api

contextBridge.exposeInMainWorld('electron', api)
