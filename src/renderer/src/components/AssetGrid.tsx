// Asset grid component for the Canvas panel
// E2-S2.1: Shows imported assets with thumbnails and metadata
// E2-S2.2: Thumbnail display
// E2-S2.3: Missing-reference indicators

import { useState, useEffect, useCallback } from 'react'
import './AssetGrid.css'

interface Asset {
  id: string
  tripId: string
  kind: 'raw' | 'highlight'
  storageMode: string
  sourcePath: string
  durationMs: number
  width: number
  height: number
  fps: number
  codec: string
  fileSize: number
  status: string
  thumbnailPath: string | null
  importedAt: string
}

interface AssetGridProps {
  tripId: string
  onSelectAsset?: (asset: Asset) => void
  onEditAsset?: (asset: Asset) => void
  selectedAssetId?: string | null
  refreshKey?: number
}

function formatDuration(ms: number): string {
  if (ms <= 0) return '0:00'
  const totalSec = Math.floor(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${min}:${sec.toString().padStart(2, '0')}`
}

function formatFileSize(bytes: number): string {
  if (bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let i = 0
  let size = bytes
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024
    i++
  }
  return `${size.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

function formatResolution(w: number, h: number): string {
  if (w === 0 || h === 0) return ''
  if (h >= 2160) return '4K'
  if (h >= 1440) return '1440p'
  if (h >= 1080) return '1080p'
  if (h >= 720) return '720p'
  return `${w}x${h}`
}

function AssetCard({
  asset,
  selected,
  onSelect,
  onDoubleClick,
  thumbUrl,
}: {
  asset: Asset
  selected: boolean
  onSelect: () => void
  onDoubleClick?: () => void
  thumbUrl: string | null
}) {
  const isMissing = asset.status === 'missing'
  const fileName = asset.sourcePath.split('/').pop() || asset.sourcePath.split('\\').pop() || ''

  return (
    <div
      className={`asset-card ${selected ? 'asset-card--selected' : ''} ${isMissing ? 'asset-card--missing' : ''}`}
      onClick={onSelect}
      onDoubleClick={onDoubleClick}
    >
      <div className="asset-card-thumb">
        {thumbUrl ? (
          <img src={`media-local://${encodeURI(thumbUrl)}`} alt={fileName} className="asset-card-img" />
        ) : (
          <div className="asset-card-placeholder">
            {isMissing ? '\u26A0' : '\u25B6'}
          </div>
        )}
        {asset.durationMs > 0 && (
          <span className="asset-card-duration">{formatDuration(asset.durationMs)}</span>
        )}
        {isMissing && <span className="asset-card-badge asset-card-badge--missing">Missing</span>}
        {asset.kind === 'highlight' && (
          <span className="asset-card-badge asset-card-badge--highlight">Highlight</span>
        )}
      </div>
      <div className="asset-card-info">
        <span className="asset-card-name" title={fileName}>{fileName}</span>
        <span className="asset-card-meta">
          {formatResolution(asset.width, asset.height)}
          {asset.fps > 0 && ` ${Math.round(asset.fps)}fps`}
          {asset.fileSize > 0 && ` \u00B7 ${formatFileSize(asset.fileSize)}`}
        </span>
      </div>
    </div>
  )
}

export function AssetGrid({ tripId, onSelectAsset, onEditAsset, selectedAssetId, refreshKey }: AssetGridProps) {
  const [assets, setAssets] = useState<Asset[]>([])
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<{
    imported: number
    skipped: number
    errors: number
  } | null>(null)
  const [filter, setFilter] = useState<'all' | 'raw' | 'highlight'>('all')

  const loadAssets = useCallback(async () => {
    if (!tripId) return
    setLoading(true)
    try {
      const result = (await window.electron.listAssets(tripId)) as Asset[]
      setAssets(result)

      // Generate thumbnails for any assets that don't have them
      for (const asset of result) {
        if (!asset.thumbnailPath && asset.status !== 'missing') {
          window.electron.generateThumbnail(asset.id).then((res: { success: boolean; path?: string }) => {
            if (res.success && res.path) {
              setThumbnails((prev) => ({ ...prev, [asset.id]: res.path! }))
            }
          })
        } else if (asset.thumbnailPath) {
          setThumbnails((prev) => ({ ...prev, [asset.id]: asset.thumbnailPath! }))
        }
      }
    } finally {
      setLoading(false)
    }
  }, [tripId, refreshKey])

  useEffect(() => {
    loadAssets()
  }, [loadAssets])

  const handleImport = async () => {
    const paths = await window.electron.showImportDialog()
    if (!paths) return

    setImporting(true)
    setImportResult(null)
    try {
      const result = await window.electron.importFiles(tripId, paths)
      setImportResult({
        imported: result.imported.length,
        skipped: result.skipped.length,
        errors: result.errors.length,
      })
      loadAssets()
    } catch (err) {
      console.error('Import failed:', err)
    } finally {
      setImporting(false)
    }
  }

  const handleDelete = async (assetId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    await window.electron.deleteAsset(assetId)
    loadAssets()
  }

  const handleToggleKind = async (asset: Asset, e: React.MouseEvent) => {
    e.stopPropagation()
    const newKind = asset.kind === 'raw' ? 'highlight' : 'raw'
    await window.electron.updateAssetKind(asset.id, newKind)
    loadAssets()
  }

  const filteredAssets =
    filter === 'all' ? assets : assets.filter((a) => a.kind === filter)

  return (
    <div className="asset-grid-container">
      <div className="asset-grid-toolbar">
        <div className="asset-grid-filters">
          {(['all', 'raw', 'highlight'] as const).map((f) => (
            <button
              key={f}
              className={`asset-filter-btn ${filter === f ? 'asset-filter-btn--active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f === 'all' ? `All (${assets.length})` : `${f.charAt(0).toUpperCase() + f.slice(1)} (${assets.filter((a) => a.kind === f).length})`}
            </button>
          ))}
        </div>
        <button
          className="asset-import-btn"
          onClick={handleImport}
          disabled={importing}
        >
          {importing ? 'Importing...' : 'Import Media'}
        </button>
      </div>

      {importResult && (
        <div className="asset-import-report">
          <span className="text-success">{importResult.imported} imported</span>
          {importResult.skipped > 0 && (
            <span className="text-warning"> \u00B7 {importResult.skipped} skipped</span>
          )}
          {importResult.errors > 0 && (
            <span className="text-error"> \u00B7 {importResult.errors} errors</span>
          )}
          <button
            className="asset-import-report-close"
            onClick={() => setImportResult(null)}
          >
            {'\u2715'}
          </button>
        </div>
      )}

      {loading ? (
        <div className="asset-grid-empty">
          <p>Loading media...</p>
        </div>
      ) : filteredAssets.length === 0 ? (
        <div className="asset-grid-empty">
          <p>{assets.length === 0 ? 'No media imported yet' : 'No matching assets'}</p>
          {assets.length === 0 && (
            <button className="asset-import-btn" onClick={handleImport} disabled={importing}>
              Import Media
            </button>
          )}
        </div>
      ) : (
        <div className="asset-grid">
          {filteredAssets.map((asset) => (
            <AssetCard
              key={asset.id}
              asset={asset}
              selected={selectedAssetId === asset.id}
              onSelect={() => onSelectAsset?.(asset)}
              onDoubleClick={() => onEditAsset?.(asset)}
              thumbUrl={thumbnails[asset.id] || null}
            />
          ))}
        </div>
      )}
    </div>
  )
}
