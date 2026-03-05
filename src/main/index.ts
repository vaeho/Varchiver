// Electron main process entry point
// E1-S1.0-T01: Electron + TypeScript app structure

import { app, BrowserWindow, shell, protocol } from 'electron'
import { existsSync } from 'fs'
import { join, normalize } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { initDatabase, closeDatabase, recoverStaleJobs } from './db'
import { registerIpcHandlers } from './ipc'
import { startWorker, stopWorker } from './worker/manager'
import { getAppDataPath } from './paths'
import { initUpdater } from './updater'

let mainWindow: BrowserWindow | null = null

function resolveMediaLocalPath(url: string): string {
  const parsed = new URL(url)
  const rawPath = parsed.host ? `/${parsed.host}${parsed.pathname}` : parsed.pathname
  let filePath = normalize(decodeURIComponent(rawPath))

  // Windows URLs are encoded as /C:/path, but fs path should be C:/path
  if (process.platform === 'win32' && /^\/[a-zA-Z]:/.test(filePath)) {
    filePath = filePath.slice(1)
  }

  return filePath
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    backgroundColor: '#0a0a0c',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 16 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  // Open external links in system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  // Load renderer
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// Register custom protocol for serving local media files (thumbnails, proxies, videos).
// Chromium blocks file:// from HTTP origins (Vite dev server), so we use a custom scheme.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'media-local',
    privileges: {
      stream: true,
      bypassCSP: true,
      supportFetchAPI: true,
      corsEnabled: true,
      standard: true,
      secure: true,
    },
  },
])

app.whenReady().then(() => {
  // Serve media-local:// via Chromium's native file protocol path so media seeking
  // (range requests, buffering, scrub behavior) works consistently.
  protocol.registerFileProtocol('media-local', (request, callback) => {
    try {
      const filePath = resolveMediaLocalPath(request.url)
      if (!existsSync(filePath)) {
        callback({ error: -6 })
        return
      }
      callback({ path: filePath })
    } catch (err) {
      console.error(`[MediaProtocol] Failed to serve media-local request: ${request.url}`, err)
      callback({ error: -2 })
    }
  })
  // Set app user model id for Windows
  electronApp.setAppUserModelId('com.varchiver.app')

  // Default window open behavior (dev: F12 opens DevTools)
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  console.log(`[Main] App data path: ${getAppDataPath()}`)

  // Initialize database
  initDatabase()

  // Recover any jobs left in 'running' state from previous session
  recoverStaleJobs()

  // Register IPC handlers
  registerIpcHandlers()

  // Start worker process
  startWorker()

  // Create main window
  createWindow()

  // Init auto-updater (only in packaged builds)
  if (app.isPackaged) {
    initUpdater()
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  stopWorker()
  closeDatabase()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
