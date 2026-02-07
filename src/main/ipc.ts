// IPC handler registration for main process
// E1-S1.0-T03: Main/renderer IPC boundaries and security defaults

import { ipcMain, app } from 'electron'
import { IPC_CHANNELS, type AppInfo } from '../shared/types'
import { callWorker, isWorkerRunning } from './worker/manager'
import { probeFile, verifyFfprobe } from './ffmpeg/wrapper'
import { getAppDataPath } from './paths'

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
}
