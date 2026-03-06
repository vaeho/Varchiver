import { useEffect, useMemo, useState } from 'react'
import './UploadPreflightDialog.css'

interface Asset {
  id: string
  name: string | null
  tripId: string
  originType: 'source' | 'clip' | 'compilation'
  kind: 'raw' | 'highlight'
  sourcePath: string
  durationMs: number
  startMs: number | null
  endMs: number | null
}

interface Settings {
  defaultDescriptionTemplate: string
}

type PresetId = 'high' | 'balanced' | 'smaller'
type Codec = 'h265' | 'h264'
type FpsMode = 'preserve' | 'cap60' | 'cap30'

export interface UploadLaunchRequest {
  presetId: PresetId | 'advanced_custom' | 'source_original'
  resolution: string
  bitrateKbps: number
  videoCodec: Codec
  audioCodec: 'aac'
  fps: number | null
  untouchedAssetMode: 'raw' | 'compress'
  advancedSettings?: {
    resolution: string
    bitrate: number
    codec: Codec
    fpsMode: FpsMode
    container: 'mp4'
  }
  visibility: 'unlisted' | 'private' | 'public'
  description: string
}

interface UploadPreflightDialogProps {
  visible: boolean
  assets: Asset[]
  onClose: () => void
  onStart: (request: UploadLaunchRequest) => Promise<void> | void
}

const PRESETS: { id: PresetId; label: string; description: string }[] = [
  { id: 'high', label: 'High', description: '4K, 45 Mbps, H.264' },
  { id: 'balanced', label: 'Balanced', description: '4K, 24 Mbps, H.264' },
  { id: 'smaller', label: 'Smaller / Faster', description: '1080p, 12 Mbps, H.264' },
]

function formatDuration(ms: number): string {
  if (ms <= 0) return '0:00'
  const totalSec = Math.floor(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${min}:${sec.toString().padStart(2, '0')}`
}

function buildAssetLabel(asset: Asset): string {
  if (asset.name?.trim()) return asset.name.trim()
  const fileName = asset.sourcePath.split('/').pop() || asset.sourcePath.split('\\').pop() || ''
  if (asset.originType === 'clip' && asset.startMs !== null && asset.endMs !== null) {
    return `${fileName} (${formatDuration(asset.startMs)} - ${formatDuration(asset.endMs)})`
  }
  return fileName
}

function isUntouchedAsset(asset: Asset): boolean {
  return asset.originType === 'source'
}

function getPresetDefaults(presetId: PresetId): {
  resolution: string
  bitrate: number
  codec: Codec
  fpsMode: FpsMode
} {
  if (presetId === 'high') {
    return { resolution: 'source', bitrate: 45000, codec: 'h264', fpsMode: 'preserve' }
  }
  if (presetId === 'smaller') {
    return { resolution: '1080p', bitrate: 12000, codec: 'h264', fpsMode: 'cap60' }
  }
  return { resolution: 'source', bitrate: 24000, codec: 'h264', fpsMode: 'preserve' }
}

function getRequestedExportSettings(
  presetId: PresetId,
  showAdvanced: boolean,
  advanced: { resolution: string; bitrate: number; codec: Codec; fpsMode: FpsMode },
  h265Available: boolean
): UploadLaunchRequest {
  const base = showAdvanced ? advanced : getPresetDefaults(presetId)
  const effectiveCodec: Codec = base.codec === 'h265' && !h265Available ? 'h264' : base.codec

  return {
    presetId: showAdvanced ? 'advanced_custom' : presetId,
    resolution: base.resolution,
    bitrateKbps: base.bitrate,
    videoCodec: effectiveCodec,
    audioCodec: 'aac',
    fps: base.fpsMode === 'cap60' ? 60 : base.fpsMode === 'cap30' ? 30 : null,
    untouchedAssetMode: 'raw',
    advancedSettings: showAdvanced
      ? {
          resolution: base.resolution,
          bitrate: base.bitrate,
          codec: effectiveCodec,
          fpsMode: base.fpsMode,
          container: 'mp4',
        }
      : undefined,
    visibility: 'unlisted',
    description: '',
  }
}

export function UploadPreflightDialog({
  visible,
  assets,
  onClose,
  onStart,
}: UploadPreflightDialogProps) {
  const [selectedPreset, setSelectedPreset] = useState<PresetId>('balanced')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [advResolution, setAdvResolution] = useState('source')
  const [advBitrate, setAdvBitrate] = useState(24000)
  const [advCodec, setAdvCodec] = useState<Codec>('h265')
  const [advFpsMode, setAdvFpsMode] = useState<FpsMode>('preserve')
  const [visibility, setVisibility] = useState<'unlisted' | 'private' | 'public'>('unlisted')
  const [description, setDescription] = useState('')
  const [ytConnected, setYtConnected] = useState(true)
  const [h265Available, setH265Available] = useState(true)
  const [starting, setStarting] = useState(false)
  const [untouchedAssetMode, setUntouchedAssetMode] = useState<'raw' | 'compress'>('raw')

  useEffect(() => {
    if (!visible) return

    void (async () => {
      const [settings, ytStatus, canUseH265] = await Promise.all([
        window.electron.getSettings() as Promise<Settings>,
        window.electron.ytStatus() as Promise<{ connected: boolean }>,
        window.electron.checkH265(),
      ])

      setDescription(settings.defaultDescriptionTemplate || '')
      setYtConnected(ytStatus.connected)
      setH265Available(canUseH265)
      setUntouchedAssetMode('raw')
      setStarting(false)
    })()
  }, [visible])

  const untouchedAssetCount = useMemo(
    () => assets.filter((asset) => isUntouchedAsset(asset)).length,
    [assets]
  )

  const requestSettings = useMemo(
    () =>
      getRequestedExportSettings(
        selectedPreset,
        showAdvanced,
        {
          resolution: advResolution,
          bitrate: advBitrate,
          codec: advCodec,
          fpsMode: advFpsMode,
        },
        h265Available
      ),
    [selectedPreset, showAdvanced, advResolution, advBitrate, advCodec, advFpsMode, h265Available]
  )

  if (!visible) return null

  const applyPresetToAdvanced = (presetId: PresetId) => {
    const defaults = getPresetDefaults(presetId)
    setAdvResolution(defaults.resolution)
    setAdvBitrate(defaults.bitrate)
    setAdvCodec(defaults.codec)
    setAdvFpsMode(defaults.fpsMode)
  }

  const handleStart = async () => {
    if (!ytConnected || assets.length === 0) return

    setStarting(true)
    try {
      await onStart({
        ...requestSettings,
        visibility,
        description,
        untouchedAssetMode,
      })
      onClose()
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="upload-preflight-overlay" onClick={() => !starting && onClose()}>
      <div className="upload-preflight-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="upload-preflight-header">
          <div>
            <h2 className="upload-preflight-title">Upload</h2>
            <p className="upload-preflight-subtitle">
              Choose one export setup for this batch. Matching exports will be reused automatically.
            </p>
          </div>
          <button
            className="upload-preflight-close"
            onClick={onClose}
            disabled={starting}
          >
            {'\u2715'}
          </button>
        </div>

        <div className="upload-preflight-body">
          {!ytConnected && (
            <div className="upload-preflight-notice upload-preflight-notice--warning">
              Connect your YouTube account in Settings before uploading.
            </div>
          )}
          {!h265Available && requestSettings.videoCodec === 'h264' && (
            <div className="upload-preflight-notice">
              H.265 is not available on this system. Upload prep will use H.264 instead.
            </div>
          )}

          <section className="upload-preflight-section">
            <h3 className="upload-preflight-section-title">Quality</h3>
            <div className="upload-preflight-presets">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  className={`upload-preflight-preset ${!showAdvanced && selectedPreset === preset.id ? 'upload-preflight-preset--active' : ''}`}
                  onClick={() => {
                    setSelectedPreset(preset.id)
                    setShowAdvanced(false)
                  }}
                  disabled={starting}
                >
                  <span className="upload-preflight-preset-name">{preset.label}</span>
                  <span className="upload-preflight-preset-desc">{preset.description}</span>
                </button>
              ))}
            </div>
            <button
              className="upload-preflight-link"
              onClick={() => {
                if (!showAdvanced) {
                  applyPresetToAdvanced(selectedPreset)
                }
                setShowAdvanced((value) => !value)
              }}
              disabled={starting}
            >
              {showAdvanced ? 'Use Preset' : 'Advanced Settings'}
            </button>

            {showAdvanced && (
              <div className="upload-preflight-advanced">
                <label className="upload-preflight-field">
                  <span>Resolution</span>
                  <select value={advResolution} onChange={(event) => setAdvResolution(event.target.value)}>
                    <option value="source">Source</option>
                    <option value="1080p">1080p</option>
                    <option value="720p">720p</option>
                  </select>
                </label>
                <label className="upload-preflight-field">
                  <span>Bitrate (kbps)</span>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={advBitrate}
                    onChange={(event) => setAdvBitrate(Number(event.target.value))}
                  />
                </label>
                <label className="upload-preflight-field">
                  <span>Codec</span>
                  <select value={advCodec} onChange={(event) => setAdvCodec(event.target.value as Codec)}>
                    <option value="h265">H.265</option>
                    <option value="h264">H.264</option>
                  </select>
                </label>
                <label className="upload-preflight-field">
                  <span>Frame Rate</span>
                  <select value={advFpsMode} onChange={(event) => setAdvFpsMode(event.target.value as FpsMode)}>
                    <option value="preserve">Preserve Original</option>
                    <option value="cap60">Cap at 60 fps</option>
                    <option value="cap30">Cap at 30 fps</option>
                  </select>
                </label>
              </div>
            )}
          </section>

          <section className="upload-preflight-section">
            <h3 className="upload-preflight-section-title">YouTube</h3>
            <div className="upload-preflight-youtube">
              <label className="upload-preflight-field">
                <span>Visibility</span>
                <select value={visibility} onChange={(event) => setVisibility(event.target.value as 'unlisted' | 'private' | 'public')}>
                  <option value="unlisted">Unlisted</option>
                  <option value="private">Private</option>
                  <option value="public">Public</option>
                </select>
              </label>
              <label className="upload-preflight-field upload-preflight-field--full">
                <span>Description</span>
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={4}
                />
              </label>
            </div>
          </section>

          {untouchedAssetCount > 0 && (
            <section className="upload-preflight-section">
              <h3 className="upload-preflight-section-title">Untouched Assets</h3>
              <div className="upload-preflight-mode-options">
                <button
                  type="button"
                  className={`upload-preflight-mode-option ${untouchedAssetMode === 'raw' ? 'upload-preflight-mode-option--active' : ''}`}
                  onClick={() => setUntouchedAssetMode('raw')}
                  disabled={starting}
                >
                  <span className="upload-preflight-mode-title">Upload Original File</span>
                  <span className="upload-preflight-mode-desc">
                    Faster for untouched assets. Edited clips and compilations still render first.
                  </span>
                </button>
                <button
                  type="button"
                  className={`upload-preflight-mode-option ${untouchedAssetMode === 'compress' ? 'upload-preflight-mode-option--active' : ''}`}
                  onClick={() => setUntouchedAssetMode('compress')}
                  disabled={starting}
                >
                  <span className="upload-preflight-mode-title">Prepare Compressed Upload</span>
                  <span className="upload-preflight-mode-desc">
                    Uses the chosen preset for untouched assets too, which can save bandwidth but takes longer to start.
                  </span>
                </button>
              </div>
            </section>
          )}

          <section className="upload-preflight-section">
            <div className="upload-preflight-section-head">
              <h3 className="upload-preflight-section-title">Batch</h3>
              <span>{assets.length} asset{assets.length === 1 ? '' : 's'}</span>
            </div>
            <div className="upload-preflight-asset-list">
              {assets.map((asset) => (
                <div key={asset.id} className="upload-preflight-asset-row">
                  <div className="upload-preflight-asset-copy">
                    <span className="upload-preflight-asset-name">{buildAssetLabel(asset)}</span>
                    <span className="upload-preflight-asset-meta">{formatDuration(asset.durationMs)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="upload-preflight-footer">
          <button className="upload-preflight-btn" onClick={onClose} disabled={starting}>
            Close
          </button>
          <button
            className="upload-preflight-btn upload-preflight-btn--primary"
            onClick={() => void handleStart()}
            disabled={starting || !ytConnected || assets.length === 0}
          >
            {starting ? 'Starting…' : `Start Upload${assets.length > 1 ? 's' : ''}`}
          </button>
        </div>
      </div>
    </div>
  )
}
