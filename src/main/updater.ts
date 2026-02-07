// Auto-update module
// E6-S6.2-T04/T05: Configurable update behavior with manual fallback

import { autoUpdater } from 'electron-updater'
import { BrowserWindow, dialog } from 'electron'
import { getSettings } from './db/settings-queries'

let updateAvailable = false

/**
 * Initialize the auto-updater based on user settings.
 */
export function initUpdater(): void {
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false

  autoUpdater.on('update-available', (info) => {
    updateAvailable = true
    const settings = getSettings()

    if (settings.updateModePreference === 'background_download_prompt') {
      // Download in background, then prompt to install
      autoUpdater.downloadUpdate()
    } else {
      // notify_only: just tell the user
      const win = BrowserWindow.getFocusedWindow()
      if (win) {
        dialog.showMessageBox(win, {
          type: 'info',
          title: 'Update Available',
          message: `Varchiver ${info.version} is available.`,
          detail: 'You can download it from the GitHub releases page.',
          buttons: ['OK'],
        })
      }
    }
  })

  autoUpdater.on('update-downloaded', () => {
    const win = BrowserWindow.getFocusedWindow()
    if (win) {
      dialog
        .showMessageBox(win, {
          type: 'info',
          title: 'Update Ready',
          message: 'Update has been downloaded.',
          detail: 'Restart the app to apply the update.',
          buttons: ['Restart Now', 'Later'],
          defaultId: 0,
        })
        .then(({ response }) => {
          if (response === 0) {
            autoUpdater.quitAndInstall()
          }
        })
    }
  })

  autoUpdater.on('error', (err) => {
    console.error('[Updater] Error:', err.message)
  })

  // Check for updates (non-blocking)
  autoUpdater.checkForUpdates().catch((err) => {
    console.log('[Updater] Update check failed (offline?):', err.message)
  })
}

/**
 * Manual check for updates (from Settings or menu).
 */
export async function checkForUpdates(): Promise<{
  available: boolean
  version?: string
}> {
  try {
    const result = await autoUpdater.checkForUpdates()
    if (result?.updateInfo) {
      return { available: true, version: result.updateInfo.version }
    }
    return { available: false }
  } catch {
    return { available: false }
  }
}

export function isUpdateAvailable(): boolean {
  return updateAvailable
}
