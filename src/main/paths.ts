// App-managed data directories using standard OS app-data paths
// E1-S1.0-T09

import { app } from 'electron'
import { join } from 'path'
import { mkdirSync, existsSync } from 'fs'

function ensureDir(dir: string): string {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

// Base data directory: ~/Library/Application Support/Varchiver (macOS)
//                      %APPDATA%/Varchiver (Windows)
export function getAppDataPath(): string {
  return ensureDir(join(app.getPath('userData')))
}

// Database file location
export function getDbPath(): string {
  return join(getAppDataPath(), 'varchiver.db')
}

// Generated proxies directory
export function getProxiesPath(): string {
  return ensureDir(join(getAppDataPath(), 'proxies'))
}

// Thumbnails directory
export function getThumbnailsPath(): string {
  return ensureDir(join(getAppDataPath(), 'thumbnails'))
}

// Export artifacts directory
export function getExportsPath(): string {
  return ensureDir(join(getAppDataPath(), 'exports'))
}

// Managed copies directory (when storage mode = managed_copy)
export function getManagedCopiesPath(): string {
  return ensureDir(join(getAppDataPath(), 'managed'))
}

// Log files directory
export function getLogsPath(): string {
  return ensureDir(join(getAppDataPath(), 'logs'))
}
