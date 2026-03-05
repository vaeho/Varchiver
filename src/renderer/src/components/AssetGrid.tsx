// Asset grid component for the Canvas panel
// E2-S2.1: Shows imported assets with thumbnails and metadata
// E2-S2.2: Thumbnail display
// E2-S2.3: Missing-reference indicators

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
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
  onSelect: (e: React.MouseEvent<HTMLDivElement>) => void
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

export function AssetGrid({ tripId, onSelectAsset, onEditAsset, refreshKey }: AssetGridProps) {
  const [assets, setAssets] = useState<Asset[]>([])
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({})
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [anchorId, setAnchorId] = useState<string | null>(null)
  const [selectionMode, setSelectionMode] = useState(false)
  const [showActionsMenu, setShowActionsMenu] = useState(false)
  const [loading, setLoading] = useState(true)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<{
    imported: number
    skipped: number
    errors: number
  } | null>(null)
  const [filter, setFilter] = useState<'all' | 'raw' | 'highlight'>('all')
  const actionsMenuRef = useRef<HTMLDivElement>(null)
  const actionsButtonRef = useRef<HTMLButtonElement>(null)
  const filteredAssets = useMemo(
    () => (filter === 'all' ? assets : assets.filter((a) => a.kind === filter)),
    [assets, filter]
  )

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

  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev
      const valid = new Set(assets.map((a) => a.id))
      const next = new Set(Array.from(prev).filter((id) => valid.has(id)))
      return next
    })
  }, [assets])

  useEffect(() => {
    if (selectedIds.size === 0 && showActionsMenu) {
      setShowActionsMenu(false)
    }
  }, [selectedIds, showActionsMenu])

  useEffect(() => {
    if (!showActionsMenu) return

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      const menuEl = actionsMenuRef.current
      const buttonEl = actionsButtonRef.current
      if (!menuEl || !buttonEl) return
      if (menuEl.contains(target) || buttonEl.contains(target)) return
      setShowActionsMenu(false)
    }

    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [showActionsMenu])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'a') return

      const target = event.target as HTMLElement | null
      if (target && target.closest('input, textarea, select, [contenteditable="true"]')) return

      if (filteredAssets.length === 0) return
      event.preventDefault()

      const nextIds = new Set(filteredAssets.map((asset) => asset.id))
      setSelectedIds(nextIds)
      const last = filteredAssets[filteredAssets.length - 1]
      setAnchorId(last.id)
      onSelectAsset?.(last)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [filteredAssets, onSelectAsset])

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

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    const confirmed = window.confirm(
      `Remove ${ids.length} selected asset${ids.length === 1 ? '' : 's'} from this trip?`
    )
    if (!confirmed) return

    await Promise.all(ids.map((id) => window.electron.deleteAsset(id)))
    setSelectedIds(new Set())
    setAnchorId(null)
    setShowActionsMenu(false)
    loadAssets()
  }

  const selectRange = (startId: string, endId: string, additive: boolean) => {
    const startIndex = filteredAssets.findIndex((a) => a.id === startId)
    const endIndex = filteredAssets.findIndex((a) => a.id === endId)
    if (startIndex === -1 || endIndex === -1) return false

    const rangeStart = Math.min(startIndex, endIndex)
    const rangeEnd = Math.max(startIndex, endIndex)
    const rangeIds = filteredAssets.slice(rangeStart, rangeEnd + 1).map((a) => a.id)

    setSelectedIds((prev) => {
      if (!additive) return new Set(rangeIds)
      const next = new Set(prev)
      for (const id of rangeIds) {
        next.add(id)
      }
      return next
    })
    return true
  }

  const handleCardSelect = (asset: Asset, e: React.MouseEvent<HTMLDivElement>) => {
    const isToggle = e.metaKey || e.ctrlKey
    const isRange = e.shiftKey
    const shouldToggleByClick = selectionMode && !isRange

    if (isRange && anchorId) {
      const didSelect = selectRange(anchorId, asset.id, isToggle)
      if (didSelect) {
        onSelectAsset?.(asset)
        return
      }
    }

    if (isToggle || shouldToggleByClick) {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        if (next.has(asset.id)) next.delete(asset.id)
        else next.add(asset.id)
        return next
      })
      setAnchorId(asset.id)
      onSelectAsset?.(asset)
      return
    }

    setSelectedIds(new Set([asset.id]))
    setAnchorId(asset.id)
    setShowActionsMenu(false)
    onSelectAsset?.(asset)
  }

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
        <div className="asset-grid-actions">
          <button
            className={`asset-select-mode-btn ${selectionMode ? 'asset-select-mode-btn--active' : ''}`}
            onClick={() => setSelectionMode((prev) => !prev)}
            title={selectionMode ? 'Disable click-selection mode' : 'Enable click-selection mode'}
          >
            {selectionMode ? 'Selecting' : 'Select'}
          </button>
          <div className="asset-actions-wrap">
            <button
              ref={actionsButtonRef}
              className="asset-remove-btn"
              onClick={() => setShowActionsMenu((prev) => !prev)}
              disabled={selectedIds.size === 0 || importing}
              title="Selected asset actions"
            >
              Actions {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
            </button>
            {showActionsMenu && selectedIds.size > 0 && (
              <div ref={actionsMenuRef} className="asset-actions-menu">
                <button
                  className="asset-actions-menu-btn asset-actions-menu-btn--danger"
                  onClick={() => {
                    void handleBulkDelete()
                  }}
                >
                  Remove Selected
                </button>
              </div>
            )}
          </div>
          <button
            className="asset-import-btn"
            onClick={handleImport}
            disabled={importing}
          >
            {importing ? 'Importing...' : 'Import Media'}
          </button>
        </div>
      </div>

      {importResult && (
        <div className="asset-import-report">
          <span className="text-success">{importResult.imported} imported</span>
          {importResult.skipped > 0 && (
            <span className="text-warning">{` · ${importResult.skipped} skipped`}</span>
          )}
          {importResult.errors > 0 && (
            <span className="text-error">{` · ${importResult.errors} errors`}</span>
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
              selected={selectedIds.has(asset.id)}
              onSelect={(e) => handleCardSelect(asset, e)}
              onDoubleClick={() => onEditAsset?.(asset)}
              thumbUrl={thumbnails[asset.id] || null}
            />
          ))}
        </div>
      )}
    </div>
  )
}
