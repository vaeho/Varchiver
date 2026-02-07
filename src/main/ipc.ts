// IPC handler registration for main process
// E1-S1.0-T03: Main/renderer IPC boundaries and security defaults
// E1-S1.1-T01: Trip CRUD handlers
// E1-S1.2: Settings handlers

import { ipcMain, app } from 'electron'
import { IPC_CHANNELS, type AppInfo } from '../shared/types'
import { callWorker, isWorkerRunning } from './worker/manager'
import { probeFile } from './ffmpeg/wrapper'
import { getAppDataPath } from './paths'
import {
  createTrip,
  listTrips,
  updateTrip,
  deleteTrip,
  type CreateTripInput,
  type UpdateTripInput,
} from './db/trips'
import { getSettings, updateSettings, type SettingsUpdate } from './db/settings-queries'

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
}
