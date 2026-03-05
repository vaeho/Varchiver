// Export panel component for preset selection and export execution
// E4-S4.1: Export presets + advanced controls

import { useState } from 'react'
import './ExportPanel.css'

interface Clip {
  id: string
  assetId: string
  startMs: number
  endMs: number
  audioMode: string
}

interface Sequence {
  id: string
  name: string
}

interface ExportPanelProps {
  tripId: string
  clips: Clip[]
  sequences: Sequence[]
  selectedAssetId?: string | null
  onExportComplete?: () => void
}

const PRESET_LIST = [
  {
    id: 'high',
    label: 'High',
    desc: '4K, 45 Mbps, H.265',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    desc: '4K, 24 Mbps, H.265',
  },
  {
    id: 'smaller',
    label: 'Smaller / Faster',
    desc: '1080p, 12 Mbps, H.264',
  },
]

function formatTime(ms: number): string {
  if (ms < 0) ms = 0
  const totalSec = ms / 1000
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${min}:${sec.toFixed(1).padStart(4, '0')}`
}

export function ExportPanel({ tripId, clips, sequences, selectedAssetId, onExportComplete }: ExportPanelProps) {
  const [selectedPreset, setSelectedPreset] = useState('balanced')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [sourceType, setSourceType] = useState<'clip' | 'asset' | 'sequence'>('clip')
  const [sourceId, setSourceId] = useState<string>('')
  const [exporting, setExporting] = useState(false)
  const [result, setResult] = useState<{
    success: boolean
    path?: string
    error?: string
    fallback?: boolean
  } | null>(null)

  // Advanced settings
  const [advResolution, setAdvResolution] = useState('source')
  const [advBitrate, setAdvBitrate] = useState(24000)
  const [advCodec, setAdvCodec] = useState<'h265' | 'h264'>('h265')
  const [advFps, setAdvFps] = useState('preserve')

  const applyPresetToAdvanced = (presetId: string) => {
    const preset = PRESET_LIST.find((p) => p.id === presetId)
    if (!preset) return

    if (preset.id === 'high') {
      setAdvResolution('source')
      setAdvBitrate(45000)
      setAdvCodec('h265')
      setAdvFps('preserve')
      return
    }

    if (preset.id === 'balanced') {
      setAdvResolution('source')
      setAdvBitrate(24000)
      setAdvCodec('h265')
      setAdvFps('preserve')
      return
    }

    setAdvResolution('1080p')
    setAdvBitrate(12000)
    setAdvCodec('h264')
    setAdvFps('cap60')
  }

  const handleExport = async () => {
    if (!sourceId) return

    setExporting(true)
    setResult(null)

    const options: Record<string, unknown> = {
      sourceType,
      sourceId,
      presetId: showAdvanced ? 'advanced_custom' : selectedPreset,
    }

    if (showAdvanced) {
      options.advancedSettings = {
        resolution: advResolution,
        bitrate: advBitrate,
        codec: advCodec,
        fpsMode: advFps,
        container: 'mp4',
      }
    }

    try {
      const res = await window.electron.runExport(tripId, options as never)
      setResult({
        success: res.success,
        path: res.outputPath,
        error: res.error,
        fallback: res.h265Fallback,
      })
      if (res.success) onExportComplete?.()
    } catch (err) {
      setResult({
        success: false,
        error: err instanceof Error ? err.message : 'Export failed',
      })
    } finally {
      setExporting(false)
    }
  }

  // Auto-select first available source
  const hasClips = clips.length > 0
  const hasSequences = sequences.length > 0
  const hasAsset = !!selectedAssetId
  const sourceValue = sourceId ? `${sourceType}:${sourceId}` : ''

  return (
    <div className="export-panel">
      <div className="export-panel-title">Export</div>

      <div className="export-source">
        <div className="export-field">
          <label>Source</label>
          <select
            value={sourceValue}
            onChange={(e) => {
              const [type, id] = e.target.value.split(':')
              setSourceType(type as 'clip' | 'asset' | 'sequence')
              setSourceId(id)
            }}
          >
            <option value="">Select source...</option>
            {hasAsset && (
              <option value={`asset:${selectedAssetId}`}>
                Current Asset (full)
              </option>
            )}
            {hasClips && (
              <optgroup label="Clips">
                {clips.map((c) => (
                  <option key={c.id} value={`clip:${c.id}`}>
                    {formatTime(c.startMs)} {'\u2192'} {formatTime(c.endMs)}
                    {c.audioMode === 'mute' ? ' (muted)' : ''}
                  </option>
                ))}
              </optgroup>
            )}
            {hasSequences && (
              <optgroup label="Sequences">
                {sequences.map((s) => (
                  <option key={s.id} value={`sequence:${s.id}`}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>
      </div>

      <div className="export-presets">
        {PRESET_LIST.map((p) => (
          <div
            key={p.id}
            className={`export-preset-card ${!showAdvanced && selectedPreset === p.id ? 'export-preset-card--selected' : ''}`}
            onClick={() => {
              setSelectedPreset(p.id)
              setShowAdvanced(false)
            }}
          >
            <div className="export-preset-name">{p.label}</div>
            <div className="export-preset-desc">{p.desc}</div>
          </div>
        ))}
      </div>

      <button
        className="export-advanced-toggle"
        onClick={() => {
          if (!showAdvanced) {
            applyPresetToAdvanced(selectedPreset)
          }
          setShowAdvanced(!showAdvanced)
        }}
      >
        {showAdvanced ? 'Use Preset' : 'Advanced Settings'}
      </button>

      {showAdvanced && (
        <div className="export-advanced">
          <div className="export-field">
            <label>Resolution</label>
            <select value={advResolution} onChange={(e) => setAdvResolution(e.target.value)}>
              <option value="source">Source (native)</option>
              <option value="1080p">1080p</option>
              <option value="720p">720p</option>
            </select>
          </div>
          <div className="export-field">
            <label>Bitrate (kbps)</label>
            <input
              type="number"
              value={advBitrate}
              onChange={(e) => setAdvBitrate(Number(e.target.value))}
              min={1000}
              max={100000}
              step={1000}
            />
          </div>
          <div className="export-field">
            <label>Codec</label>
            <select value={advCodec} onChange={(e) => setAdvCodec(e.target.value as 'h265' | 'h264')}>
              <option value="h265">H.265 (HEVC)</option>
              <option value="h264">H.264 (AVC)</option>
            </select>
          </div>
          <div className="export-field">
            <label>Frame Rate</label>
            <select value={advFps} onChange={(e) => setAdvFps(e.target.value)}>
              <option value="preserve">Preserve Original</option>
              <option value="cap60">Cap at 60 fps</option>
              <option value="cap30">Cap at 30 fps</option>
            </select>
          </div>
        </div>
      )}

      <button
        className="export-run-btn"
        onClick={handleExport}
        disabled={exporting || !sourceId}
      >
        {exporting ? 'Exporting...' : 'Export'}
      </button>
      {!sourceId && (
        <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginTop: 4, textAlign: 'center' }}>
          Select a source clip/asset/sequence to enable export
        </div>
      )}

      {result && (
        <div className={`export-result ${result.success ? 'export-result--success' : 'export-result--error'}`}>
          {result.success ? (
            <>Export complete</>
          ) : (
            <>Export failed: {result.error}</>
          )}
          {result.fallback && (
            <div className="export-result--fallback">
              H.265 unavailable, exported with H.264 instead
            </div>
          )}
        </div>
      )}
    </div>
  )
}
