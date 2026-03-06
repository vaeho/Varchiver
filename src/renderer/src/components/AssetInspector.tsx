// Asset inspector component for the Inspector panel
// E2-S2.1/S2.2/S2.3: Shows asset details, metadata, and status

import { useEffect, useState } from 'react'
import './AssetInspector.css'

interface Asset {
  id: string
  name: string | null
  tripId: string
  originType: 'source' | 'clip' | 'compilation'
  kind: 'raw' | 'highlight'
  sourceAssetId: string | null
  clipId: string | null
  storageMode: string
  sourcePath: string
  managedPath: string | null
  durationMs: number
  width: number
  height: number
  fps: number
  codec: string
  audioCodec: string | null
  bitrate: number
  fileSize: number
  status: string
  capturedAt: string | null
  importedAt: string
  startMs: number | null
  endMs: number | null
  audioMode: 'inherit' | 'mute' | 'custom'
  cropRegion: string | null
  zoomPreset: string | null
  markedForExport: boolean
  markedForUpload: boolean
  uploadedToYoutube: boolean
  youtubeVideoId: string | null
  youtubePlaylistId: string | null
}

interface AssetInspectorProps {
  asset: Asset | null
  onRelink?: (assetId: string) => void
  onDelete?: (assetId: string) => void
  onToggleKind?: (assetId: string, newKind: 'raw' | 'highlight') => void
  onToggleMarkedForExport?: (assetId: string, nextValue: boolean) => void
  onToggleMarkedForUpload?: (assetId: string, nextValue: boolean) => void
  onExport?: (assetId: string) => Promise<void> | void
  onUpload?: (assetId: string) => Promise<void> | void
  onRename?: (assetId: string, name: string) => void
  onEdit?: () => void
}

function formatDuration(ms: number): string {
  if (ms <= 0) return '0:00'
  const totalSec = Math.floor(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${min}:${sec.toString().padStart(2, '0')}`
}

function formatFileSize(bytes: number): string {
  if (bytes <= 0) return '-'
  const units = ['B', 'KB', 'MB', 'GB']
  let i = 0
  let size = bytes
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024
    i++
  }
  return `${size.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

function formatBitrate(bps: number): string {
  if (bps <= 0) return '-'
  const mbps = bps / 1_000_000
  return `${mbps.toFixed(1)} Mbps`
}

function InfoRow({ label, value, className = '' }: { label: string; value: string; className?: string }) {
  return (
    <div className="inspector-row">
      <span className="inspector-row-label">{label}</span>
      <span className={`inspector-row-value ${className}`}>{value}</span>
    </div>
  )
}

export function AssetInspector({
  asset,
  onRelink,
  onDelete,
  onToggleKind,
  onToggleMarkedForExport,
  onToggleMarkedForUpload,
  onExport,
  onUpload,
  onRename,
  onEdit,
}: AssetInspectorProps) {
  const [draftName, setDraftName] = useState('')
  const [runningAction, setRunningAction] = useState<'export' | 'upload' | null>(null)

  useEffect(() => {
    setDraftName(asset?.name || '')
  }, [asset?.id, asset?.name])

  if (!asset) {
    return (
      <div className="inspector-empty">
        <p>Select an asset to view details and workflow actions</p>
      </div>
    )
  }

  const isMissing = asset.status === 'missing'
  const fileName = asset.sourcePath.split('/').pop() || asset.sourcePath.split('\\').pop() || ''
  const trimmedName = draftName.trim()
  const currentName = asset.name?.trim() || ''
  const canSaveName =
    asset.originType === 'compilation'
      ? trimmedName.length > 0 && trimmedName !== currentName
      : trimmedName !== currentName
  const handleRunAction = async (action: 'export' | 'upload') => {
    const handler = action === 'export' ? onExport : onUpload
    if (!handler) return

    setRunningAction(action)
    try {
      await handler(asset.id)
    } catch (error) {
      alert(error instanceof Error ? error.message : `Failed to ${action} asset.`)
    } finally {
      setRunningAction(null)
    }
  }

  return (
    <div className="inspector-content">
      <div className="inspector-section">
        <h4 className="inspector-section-title">Asset</h4>
        <div className="inspector-field">
          <label className="inspector-field-label" htmlFor="asset-name-input">Name</label>
          <div className="inspector-field-row">
            <input
              id="asset-name-input"
              className="inspector-input"
              value={draftName}
              placeholder={asset.originType === 'compilation' ? 'Compilation name' : fileName}
              onChange={(event) => setDraftName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && canSaveName) {
                  onRename?.(asset.id, trimmedName)
                }
              }}
            />
            <button
              className="inspector-inline-btn"
              onClick={() => onRename?.(asset.id, trimmedName)}
              disabled={!canSaveName}
            >
              Save
            </button>
          </div>
        </div>
        <InfoRow
          label={asset.originType === 'compilation' ? 'Source' : 'File'}
          value={asset.originType === 'compilation' ? 'Built from clips in this trip' : fileName}
        />
        <InfoRow
          label="Status"
          value={isMissing ? 'Missing' : 'Ready'}
          className={isMissing ? 'text-error' : 'text-success'}
        />
        <InfoRow
          label="Type"
          value={
            asset.originType === 'clip'
              ? 'Clip'
              : asset.originType === 'compilation'
                ? 'Compilation'
                : 'Source'
          }
        />
        <InfoRow label="Category" value={asset.kind === 'raw' ? 'Raw' : 'Highlight'} />
        <InfoRow label="Storage" value={asset.storageMode === 'reference' ? 'Reference' : 'Managed Copy'} />
        <InfoRow label="Export Queue" value={asset.markedForExport ? 'Marked' : 'Not Marked'} />
        <InfoRow label="Upload Queue" value={asset.markedForUpload ? 'Marked' : 'Not Marked'} />
        <InfoRow
          label="Upload Status"
          value={asset.uploadedToYoutube ? 'Uploaded' : 'Not Uploaded'}
          className={asset.uploadedToYoutube ? 'text-success' : ''}
        />
        {asset.youtubeVideoId && <InfoRow label="YouTube Video" value={asset.youtubeVideoId} />}
        {asset.youtubePlaylistId && <InfoRow label="Playlist" value={asset.youtubePlaylistId} />}
      </div>

      <div className="inspector-section">
        <h4 className="inspector-section-title">Media</h4>
        <InfoRow label="Duration" value={formatDuration(asset.durationMs)} />
        <InfoRow label="Resolution" value={asset.width > 0 ? `${asset.width} x ${asset.height}` : '-'} />
        <InfoRow label="Frame Rate" value={asset.fps > 0 ? `${asset.fps} fps` : '-'} />
        <InfoRow label="Codec" value={asset.codec} />
        {asset.audioCodec && <InfoRow label="Audio" value={asset.audioCodec} />}
        <InfoRow label="Bitrate" value={formatBitrate(asset.bitrate)} />
        <InfoRow label="File Size" value={formatFileSize(asset.fileSize)} />
      </div>

      {asset.capturedAt && (
        <div className="inspector-section">
          <h4 className="inspector-section-title">Dates</h4>
          <InfoRow label="Captured" value={asset.capturedAt} />
          <InfoRow label="Imported" value={asset.importedAt} />
        </div>
      )}

      <div className="inspector-section">
        <h4 className="inspector-section-title">Path</h4>
        <div className="inspector-path">{asset.sourcePath}</div>
      </div>

      <div className="inspector-actions">
        {onEdit && (
          <button
            className="inspector-action-btn inspector-action-btn--accent"
            onClick={onEdit}
          >
            {asset.originType === 'clip' ? 'Edit Clip' : 'Edit Clips'}
          </button>
        )}
        <button
          className="inspector-action-btn"
          onClick={() => onToggleKind?.(asset.id, asset.kind === 'raw' ? 'highlight' : 'raw')}
        >
          {asset.kind === 'raw' ? 'Mark as Highlight' : 'Mark as Raw'}
        </button>
        <div className="inspector-action-row">
          <button
            className={`inspector-action-btn ${asset.markedForExport ? 'inspector-action-btn--active' : ''}`}
            onClick={() => onToggleMarkedForExport?.(asset.id, !asset.markedForExport)}
          >
            {asset.markedForExport ? 'Clear Export Mark' : 'Mark for Export'}
          </button>
          <button
            className={`inspector-action-btn ${asset.markedForUpload ? 'inspector-action-btn--active' : ''}`}
            onClick={() => onToggleMarkedForUpload?.(asset.id, !asset.markedForUpload)}
          >
            {asset.markedForUpload ? 'Clear Upload Mark' : 'Mark for Upload'}
          </button>
        </div>
        <div className="inspector-action-row">
          <button
            className="inspector-action-btn"
            onClick={() => void handleRunAction('export')}
            disabled={runningAction !== null}
          >
            {runningAction === 'export' ? 'Exporting...' : 'Export'}
          </button>
          <button
            className="inspector-action-btn"
            onClick={() => void handleRunAction('upload')}
            disabled={runningAction !== null}
          >
            {runningAction === 'upload' ? 'Uploading...' : 'Upload'}
          </button>
        </div>
        {isMissing && (
          <button
            className="inspector-action-btn inspector-action-btn--accent"
            onClick={() => onRelink?.(asset.id)}
          >
            Relink File
          </button>
        )}
        <button
          className="inspector-action-btn inspector-action-btn--danger"
          onClick={() => onDelete?.(asset.id)}
        >
          Remove
        </button>
      </div>
    </div>
  )
}
