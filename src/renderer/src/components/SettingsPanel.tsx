// Settings panel component
// E1-S1.2: Settings UI for storage mode, cleanup, playlists, metadata, theme

import { useState, useEffect, useCallback } from 'react'
import { useTheme } from '../theme/ThemeProvider'
import type { ThemeMode } from '../theme/tokens'
import './SettingsPanel.css'

interface Settings {
  defaultStorageMode: 'reference' | 'managed_copy'
  cleanupPromptMode: 'ask_each_upload' | 'always_keep' | 'always_remove'
  playlistAutoCreateDefault: boolean
  playlistNameFormat: string
  defaultDescriptionTemplate: string
  defaultTitleTemplate: string
  updateModePreference: 'notify_only' | 'background_download_prompt'
  jobConcurrencyDefault: number
  jobConcurrencyFallbackEnabled: boolean
  theme: 'dark' | 'light' | 'system'
}

interface SettingsSectionProps {
  title: string
  children: React.ReactNode
}

function SettingsSection({ title, children }: SettingsSectionProps) {
  return (
    <div className="settings-section">
      <h3 className="settings-section-title">{title}</h3>
      {children}
    </div>
  )
}

interface SettingsRowProps {
  label: string
  description?: string
  children: React.ReactNode
}

function SettingsRow({ label, description, children }: SettingsRowProps) {
  return (
    <div className="settings-row">
      <div className="settings-row-label">
        <span className="settings-row-label-text">{label}</span>
        {description && <span className="settings-row-description">{description}</span>}
      </div>
      <div className="settings-row-control">{children}</div>
    </div>
  )
}

interface SettingsPanelProps {
  visible: boolean
  onClose: () => void
}

export function SettingsPanel({ visible, onClose }: SettingsPanelProps) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const { mode, setMode } = useTheme()
  const [ytStatus, setYtStatus] = useState<{ connected: boolean; email?: string }>({ connected: false })
  const [ytConnecting, setYtConnecting] = useState(false)

  const loadSettings = useCallback(async () => {
    const result = (await window.electron.getSettings()) as Settings
    setSettings(result)
  }, [])

  useEffect(() => {
    if (visible) {
      loadSettings()
      window.electron.ytStatus().then(setYtStatus)
    }
  }, [visible, loadSettings])

  const updateSetting = async (key: string, value: unknown) => {
    await window.electron.updateSettings({ [key]: value })
    loadSettings()
  }

  const handleThemeChange = (theme: ThemeMode) => {
    setMode(theme)
    updateSetting('theme', theme)
  }

  if (!visible || !settings) return null

  return (
    <div className="settings-overlay" onClick={onClose}>
      <div className="settings-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <h2 className="settings-title">Settings</h2>
          <button className="settings-close" onClick={onClose}>
            {'\u2715'}
          </button>
        </div>
        <div className="settings-body">
          <SettingsSection title="Appearance">
            <SettingsRow label="Theme" description="App color scheme">
              <div className="settings-segmented">
                {(['dark', 'light'] as const).map((t) => (
                  <button
                    key={t}
                    className={`settings-segment ${mode === t ? 'settings-segment--active' : ''}`}
                    onClick={() => handleThemeChange(t)}
                  >
                    {t === 'dark' ? 'Dark' : 'Light'}
                  </button>
                ))}
              </div>
            </SettingsRow>
          </SettingsSection>

          <SettingsSection title="Storage">
            <SettingsRow
              label="Default storage mode"
              description="How imported files are stored"
            >
              <select
                className="settings-select"
                value={settings.defaultStorageMode}
                onChange={(e) => updateSetting('defaultStorageMode', e.target.value)}
              >
                <option value="reference">Reference in place</option>
                <option value="managed_copy">Managed copy</option>
              </select>
            </SettingsRow>
          </SettingsSection>

          <SettingsSection title="Upload">
            <SettingsRow
              label="Cleanup after upload"
              description="What happens to generated export files"
            >
              <select
                className="settings-select"
                value={settings.cleanupPromptMode}
                onChange={(e) => updateSetting('cleanupPromptMode', e.target.value)}
              >
                <option value="ask_each_upload">Ask each time</option>
                <option value="always_keep">Always keep</option>
                <option value="always_remove">Always remove</option>
              </select>
            </SettingsRow>
            <SettingsRow
              label="Auto-create playlist"
              description="Automatically create a playlist for each trip"
            >
              <label className="settings-toggle">
                <input
                  type="checkbox"
                  checked={settings.playlistAutoCreateDefault}
                  onChange={(e) =>
                    updateSetting('playlistAutoCreateDefault', e.target.checked)
                  }
                />
                <span className="settings-toggle-track" />
              </label>
            </SettingsRow>
            <SettingsRow
              label="Playlist naming"
              description="How playlists are named"
            >
              <select
                className="settings-select"
                value={settings.playlistNameFormat}
                onChange={(e) => updateSetting('playlistNameFormat', e.target.value)}
              >
                <option value="date_tripname">Date - Trip Name</option>
                <option value="tripname_date">Trip Name - Date</option>
                <option value="tripname_only">Trip Name only</option>
              </select>
            </SettingsRow>
          </SettingsSection>

          <SettingsSection title="Metadata Defaults">
            <SettingsRow
              label="Title format"
              description="Default title when none is set"
            >
              <select
                className="settings-select"
                value={settings.defaultTitleTemplate}
                onChange={(e) => updateSetting('defaultTitleTemplate', e.target.value)}
              >
                <option value="date_clip_index">Date - Clip N</option>
                <option value="tripname_clip_index">Trip - Clip N</option>
              </select>
            </SettingsRow>
          </SettingsSection>

          <SettingsSection title="Performance">
            <SettingsRow
              label="Max concurrent jobs"
              description="Number of simultaneous transcode/upload jobs"
            >
              <select
                className="settings-select"
                value={settings.jobConcurrencyDefault}
                onChange={(e) =>
                  updateSetting('jobConcurrencyDefault', parseInt(e.target.value))
                }
              >
                <option value={1}>1</option>
                <option value={2}>2 (default)</option>
                <option value={3}>3</option>
              </select>
            </SettingsRow>
            <SettingsRow
              label="Auto-fallback"
              description="Reduce to 1 job on repeated failures"
            >
              <label className="settings-toggle">
                <input
                  type="checkbox"
                  checked={settings.jobConcurrencyFallbackEnabled}
                  onChange={(e) =>
                    updateSetting('jobConcurrencyFallbackEnabled', e.target.checked)
                  }
                />
                <span className="settings-toggle-track" />
              </label>
            </SettingsRow>
          </SettingsSection>

          <SettingsSection title="Updates">
            <SettingsRow
              label="Update behavior"
              description="How app updates are handled"
            >
              <select
                className="settings-select"
                value={settings.updateModePreference}
                onChange={(e) => updateSetting('updateModePreference', e.target.value)}
              >
                <option value="notify_only">Notify only</option>
                <option value="background_download_prompt">Download + prompt</option>
              </select>
            </SettingsRow>
          </SettingsSection>

          <SettingsSection title="YouTube">
            <SettingsRow
              label="Account"
              description={ytStatus.connected ? `Connected as ${ytStatus.email || 'YouTube user'}` : 'Not connected'}
            >
              {ytStatus.connected ? (
                <button
                  className="settings-select"
                  style={{ cursor: 'pointer', background: 'var(--color-bg-hover)', border: '1px solid var(--color-border-subtle)', borderRadius: 4, padding: '4px 10px', font: 'inherit', fontSize: 12, color: 'var(--color-status-error)' }}
                  onClick={async () => {
                    await window.electron.ytDisconnect()
                    setYtStatus({ connected: false })
                  }}
                >
                  Disconnect
                </button>
              ) : (
                <button
                  className="settings-select"
                  style={{ cursor: 'pointer', background: 'var(--color-accent-default)', border: 'none', borderRadius: 4, padding: '4px 10px', font: 'inherit', fontSize: 12, color: '#fff' }}
                  disabled={ytConnecting}
                  onClick={async () => {
                    setYtConnecting(true)
                    try {
                      const res = await window.electron.ytConnect()
                      if (res.success) {
                        const status = await window.electron.ytStatus()
                        setYtStatus(status)
                      }
                    } finally {
                      setYtConnecting(false)
                    }
                  }}
                >
                  {ytConnecting ? 'Connecting...' : 'Connect'}
                </button>
              )}
            </SettingsRow>
          </SettingsSection>

          <SettingsSection title="Support">
            <SettingsRow
              label="Export logs"
              description="Save diagnostic info for bug reports"
            >
              <button
                className="settings-select"
                style={{ cursor: 'pointer', background: 'var(--color-bg-hover)', border: '1px solid var(--color-border-subtle)', borderRadius: 4, padding: '4px 10px', font: 'inherit', fontSize: 12, color: 'var(--color-text-primary)' }}
                onClick={async () => {
                  await window.electron.exportLogs()
                }}
              >
                Export
              </button>
            </SettingsRow>
            <SettingsRow
              label="Check for updates"
              description="Look for a newer version"
            >
              <button
                className="settings-select"
                style={{ cursor: 'pointer', background: 'var(--color-bg-hover)', border: '1px solid var(--color-border-subtle)', borderRadius: 4, padding: '4px 10px', font: 'inherit', fontSize: 12, color: 'var(--color-text-primary)' }}
                onClick={async () => {
                  const res = await window.electron.checkForUpdates()
                  if (res.available) {
                    alert(`Update available: v${res.version}`)
                  } else {
                    alert('You are on the latest version.')
                  }
                }}
              >
                Check
              </button>
            </SettingsRow>
          </SettingsSection>
        </div>
      </div>
    </div>
  )
}
