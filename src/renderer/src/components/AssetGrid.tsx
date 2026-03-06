// Asset grid component for the Canvas panel
// E2-S2.1: Shows imported assets with thumbnails and metadata
// E2-S2.2: Thumbnail display
// E2-S2.3: Missing-reference indicators

import { useState, useEffect, useCallback, useMemo, useRef, useLayoutEffect } from 'react'
import './AssetGrid.css'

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
  thumbnailPath: string | null
  capturedAt: string | null
  importedAt: string
  proxyPath: string | null
  proxyStatus: string
  startMs: number | null
  endMs: number | null
  audioMode: 'inherit' | 'mute' | 'custom'
  cropRegion: string | null
  zoomPreset: string | null
  markedForExport: boolean
  markedForUpload: boolean
}

interface AssetGridProps {
  tripId: string
  tripName: string
  tripDate: string | null
  onSelectAsset?: (asset: Asset | null) => void
  onEditAsset?: (asset: Asset) => void
  selectedAssetId?: string | null
  refreshKey?: number
  assetMutation?: {
    nonce: number
    type: 'patch' | 'remove'
    ids: string[]
    changes?: Partial<Asset>
  } | null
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

function buildAssetLabel(asset: Asset): string {
  if (asset.name?.trim()) return asset.name.trim()
  const fileName = asset.sourcePath.split('/').pop() || asset.sourcePath.split('\\').pop() || ''
  if (asset.originType === 'clip' && asset.startMs !== null && asset.endMs !== null) {
    return `${fileName} (${formatDuration(asset.startMs)} - ${formatDuration(asset.endMs)})`
  }
  return fileName
}

function AssetCard({
  asset,
  selected,
  onSelect,
  onContextMenu,
  onOpenMenu,
  onDoubleClick,
  thumbUrl,
}: {
  asset: Asset
  selected: boolean
  onSelect: (e: React.MouseEvent<HTMLDivElement>) => void
  onContextMenu: (e: React.MouseEvent<HTMLDivElement>) => void
  onOpenMenu: (target: HTMLElement) => void
  onDoubleClick?: () => void
  thumbUrl: string | null
}) {
  const isMissing = asset.status === 'missing'
  const fileName = buildAssetLabel(asset)
  const metaSegments = []
  const leftBadges = []
  const rightBadge =
    asset.originType === 'clip' ? 'Clip' : asset.originType === 'compilation' ? 'Compilation' : null

  if (asset.originType === 'clip' && asset.startMs !== null && asset.endMs !== null) {
    metaSegments.push(`${formatDuration(asset.durationMs)} clip`)
  } else if (asset.durationMs > 0) {
    metaSegments.push(formatDuration(asset.durationMs))
  }

  const resolution = formatResolution(asset.width, asset.height)
  if (resolution) metaSegments.push(resolution)
  if (asset.fps > 0) metaSegments.push(`${Math.round(asset.fps)}fps`)
  if (asset.fileSize > 0) metaSegments.push(formatFileSize(asset.fileSize))

  if (isMissing) {
    leftBadges.push({ label: 'Missing', className: 'asset-card-badge--missing' })
  }
  if (asset.kind === 'highlight') {
    leftBadges.push({ label: 'Highlight', className: 'asset-card-badge--highlight' })
  }
  if (asset.markedForExport) {
    leftBadges.push({ label: 'Export', className: 'asset-card-badge--export' })
  }
  if (asset.markedForUpload) {
    leftBadges.push({ label: 'Upload', className: 'asset-card-badge--upload' })
  }

  return (
    <div
      className={`asset-card ${selected ? 'asset-card--selected' : ''} ${isMissing ? 'asset-card--missing' : ''}`}
      onClick={onSelect}
      onContextMenu={onContextMenu}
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
        {leftBadges.map((badge, index) => (
          <span
            key={badge.label}
            className={`asset-card-badge ${badge.className}`}
            style={{ top: `${4 + index * 22}px` }}
          >
            {badge.label}
          </span>
        ))}
        {rightBadge && (
          <span
            className={`asset-card-badge ${
              asset.originType === 'clip' ? 'asset-card-badge--clip' : 'asset-card-badge--compilation'
            }`}
          >
            {rightBadge}
          </span>
        )}
      </div>
      <div className="asset-card-info">
        <span className="asset-card-name" title={fileName}>{fileName}</span>
        <span className="asset-card-meta">
          {metaSegments.join(' \u00B7 ')}
        </span>
        <button
          className="asset-card-menu-btn"
          type="button"
          aria-label="Open asset menu"
          title="Asset actions"
          onClick={(event) => {
            event.stopPropagation()
            onOpenMenu(event.currentTarget)
          }}
          onMouseDown={(event) => {
            event.stopPropagation()
          }}
          onContextMenu={(event) => {
            event.preventDefault()
            event.stopPropagation()
            onOpenMenu(event.currentTarget)
          }}
        >
          {'\u22EF'}
        </button>
      </div>
    </div>
  )
}

interface ExportRecord {
  id: string
  sourceType: string
  sourceId: string
  status: string
  outputPath: string | null
  createdAt: string
}

interface ActionNotice {
  tone: 'success' | 'warning' | 'error'
  message: string
}

interface SequenceRecord {
  id: string
  assetId: string | null
  name: string
}

export function AssetGrid({
  tripId,
  tripName,
  tripDate,
  onSelectAsset,
  onEditAsset,
  selectedAssetId,
  refreshKey,
  assetMutation,
}: AssetGridProps) {
  const [assets, setAssets] = useState<Asset[]>([])
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({})
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [anchorId, setAnchorId] = useState<string | null>(null)
  const [selectionMode, setSelectionMode] = useState(false)
  const [showActionsMenu, setShowActionsMenu] = useState(false)
  const [contextMenu, setContextMenu] = useState<{
    x: number
    y: number
    assetIds: string[]
    primaryAssetId: string
  } | null>(null)
  const [contextMenuPosition, setContextMenuPosition] = useState<{ top: number; left: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [importing, setImporting] = useState(false)
  const [runningAction, setRunningAction] = useState<'export' | 'upload' | null>(null)
  const [actionNotice, setActionNotice] = useState<ActionNotice | null>(null)
  const [importResult, setImportResult] = useState<{
    imported: number
    skipped: number
    errors: number
  } | null>(null)
  const [filter, setFilter] = useState<'all' | 'raw' | 'highlight' | 'markedExport' | 'markedUpload'>('all')
  const actionsMenuRef = useRef<HTMLDivElement>(null)
  const actionsButtonRef = useRef<HTMLButtonElement>(null)
  const contextMenuRef = useRef<HTMLDivElement>(null)
  const filteredAssets = useMemo(
    () => {
      if (filter === 'all') return assets
      if (filter === 'markedExport') return assets.filter((a) => a.markedForExport)
      if (filter === 'markedUpload') return assets.filter((a) => a.markedForUpload)
      return assets.filter((a) => a.kind === filter)
    },
    [assets, filter]
  )
  const selectedAssets = useMemo(
    () => assets.filter((asset) => selectedIds.has(asset.id)),
    [assets, selectedIds]
  )
  const contextMenuAssets = useMemo(
    () => (contextMenu ? assets.filter((asset) => contextMenu.assetIds.includes(asset.id)) : []),
    [assets, contextMenu]
  )
  const contextPrimaryAsset = useMemo(
    () => (contextMenu ? assets.find((asset) => asset.id === contextMenu.primaryAssetId) || null : null),
    [assets, contextMenu]
  )
  const canMarkSelectedAsHighlight = selectedAssets.some((asset) => asset.kind !== 'highlight')
  const selectedNeedsExportMark = selectedAssets.some((asset) => !asset.markedForExport)
  const selectedNeedsUploadMark = selectedAssets.some((asset) => !asset.markedForUpload)
  const contextCanMarkAsHighlight = contextMenuAssets.some((asset) => asset.kind !== 'highlight')
  const contextNeedsExportMark = contextMenuAssets.some((asset) => !asset.markedForExport)
  const contextNeedsUploadMark = contextMenuAssets.some((asset) => !asset.markedForUpload)
  const canCreateCompilation = selectedAssets.length > 1
  const markedForExportCount = assets.filter((asset) => asset.markedForExport).length
  const markedForUploadCount = assets.filter((asset) => asset.markedForUpload).length

  const loadAssets = useCallback(async () => {
    if (!tripId) return
    setLoading(true)
    try {
      const result = (await window.electron.listAssets(tripId)) as Asset[]
      setAssets(result)
      if (selectedAssetId) {
        const freshSelected = result.find((asset) => asset.id === selectedAssetId) || null
        onSelectAsset?.(freshSelected)
      }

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
  }, [tripId, selectedAssetId, onSelectAsset, refreshKey])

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
    if (!selectedAssetId) return
    setSelectedIds((prev) => {
      if (prev.size > 1 || prev.has(selectedAssetId)) return prev
      return new Set([selectedAssetId])
    })
    setAnchorId(selectedAssetId)
  }, [selectedAssetId])

  useEffect(() => {
    if (!assetMutation) return

    if (assetMutation.type === 'remove') {
      setAssets((prev) => prev.filter((asset) => !assetMutation.ids.includes(asset.id)))
      setSelectedIds((prev) => {
        const next = new Set(prev)
        for (const id of assetMutation.ids) {
          next.delete(id)
        }
        return next
      })
      setAnchorId((prev) => (prev && assetMutation.ids.includes(prev) ? null : prev))
      return
    }

    if (!assetMutation.changes) return

    setAssets((prev) =>
      prev.map((asset) =>
        assetMutation.ids.includes(asset.id)
          ? ({ ...asset, ...assetMutation.changes } as Asset)
          : asset
      )
    )
  }, [assetMutation])

  useEffect(() => {
    if (selectedIds.size === 0 && showActionsMenu) {
      setShowActionsMenu(false)
    }
  }, [selectedIds, showActionsMenu])

  useEffect(() => {
    if (!contextMenu) return

    const hasContextSelection = contextMenu.assetIds.some((assetId) => assets.some((asset) => asset.id === assetId))
    if (!hasContextSelection) {
      setContextMenu(null)
    }
  }, [assets, contextMenu])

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
    if (!contextMenu) return

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      const menuEl = contextMenuRef.current
      if (!menuEl || menuEl.contains(target)) return
      setContextMenu(null)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setContextMenu(null)
      }
    }

    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [contextMenu])

  useLayoutEffect(() => {
    if (!contextMenu) {
      setContextMenuPosition(null)
      return
    }

    const menuEl = contextMenuRef.current
    if (!menuEl) return

    const margin = 8
    const menuWidth = menuEl.offsetWidth
    const menuHeight = menuEl.offsetHeight
    const maxLeft = Math.max(margin, window.innerWidth - menuWidth - margin)
    const maxTop = Math.max(margin, window.innerHeight - menuHeight - margin)

    setContextMenuPosition({
      left: Math.max(margin, Math.min(contextMenu.x, maxLeft)),
      top: Math.max(margin, Math.min(contextMenu.y, maxTop)),
    })
  }, [contextMenu, contextMenuAssets.length])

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

  const handleDeleteAssets = async (assetIds: string[]) => {
    const ids = Array.from(new Set(assetIds))
    if (ids.length === 0) return
    const confirmed = window.confirm(
      `Remove ${ids.length} selected asset${ids.length === 1 ? '' : 's'} from this trip?`
    )
    if (!confirmed) return

    await Promise.all(ids.map((id) => window.electron.deleteAsset(id)))
    setAssets((prev) => prev.filter((asset) => !ids.includes(asset.id)))
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        next.delete(id)
      }
      return next
    })
    setAnchorId((prev) => (prev && ids.includes(prev) ? null : prev))
    setShowActionsMenu(false)
    setContextMenu(null)
    if (selectedAssetId && ids.includes(selectedAssetId)) {
      onSelectAsset?.(null)
    }
  }

  const handleBulkDelete = async () => {
    await handleDeleteAssets(Array.from(selectedIds))
  }

  const updateAssetsByIds = async (assetIds: string[], values: Record<string, unknown>) => {
    const ids = Array.from(new Set(assetIds))
    if (ids.length === 0) return

    const previousAssets = assets
    const patchedAssets = assets.map((asset) =>
      ids.includes(asset.id) ? ({ ...asset, ...values } as Asset) : asset
    )

    setAssets(patchedAssets)
    setShowActionsMenu(false)
    setContextMenu(null)

    if (selectedAssetId && ids.includes(selectedAssetId)) {
      const patchedSelected = patchedAssets.find((asset) => asset.id === selectedAssetId) || null
      onSelectAsset?.(patchedSelected)
    }

    try {
      await Promise.all(ids.map((id) => window.electron.updateAsset(id, values)))
    } catch (error) {
      setAssets(previousAssets)
      if (selectedAssetId && ids.includes(selectedAssetId)) {
        const previousSelected = previousAssets.find((asset) => asset.id === selectedAssetId) || null
        onSelectAsset?.(previousSelected)
      }
      setActionNotice({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Failed to update asset.',
      })
    }
  }

  const updateSelectedAssets = async (values: Record<string, unknown>) => {
    await updateAssetsByIds(Array.from(selectedIds), values)
  }

  const handleCreateCompilation = async () => {
    if (!canCreateCompilation) return

    const compilationIndex = assets.filter((asset) => asset.originType === 'compilation').length + 1
    const defaultName = `Compilation ${compilationIndex}`

    setActionNotice(null)

    try {
      const created = (await window.electron.createSequence(tripId, defaultName)) as SequenceRecord

      for (const asset of selectedAssets) {
        await window.electron.addAssetToSequence(created.id, asset.id)
      }

      const refreshed = (await window.electron.listAssets(tripId)) as Asset[]
      setAssets(refreshed)

      const compilationAsset = refreshed.find((asset) => asset.id === created.assetId) || null
      if (compilationAsset) {
        setSelectedIds(new Set([compilationAsset.id]))
        setAnchorId(compilationAsset.id)
        onSelectAsset?.(compilationAsset)
        onEditAsset?.(compilationAsset)
      }
    } catch (err) {
      setActionNotice({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Failed to create compilation.',
      })
    }
  }

  const buildUploadTitle = (asset: Asset) => {
    const datePrefix = tripDate || new Date().toISOString().split('T')[0]
    const sourceName = buildAssetLabel(asset) || 'Video'
    return `${datePrefix} - ${tripName} - ${sourceName}`
  }

  const runExportForAssets = async (targetAssets: Asset[]) => {
    if (targetAssets.length === 0) return

    setRunningAction('export')
    setActionNotice(null)

    let successCount = 0
    let failureCount = 0

    try {
      for (const asset of targetAssets) {
        try {
          const result = await window.electron.runExport(tripId, {
            sourceType: 'asset',
            sourceId: asset.id,
            presetId: 'balanced',
          } as never)

          if (result.success) {
            successCount += 1
          } else {
            failureCount += 1
          }
        } catch {
          failureCount += 1
        }
      }

      setShowActionsMenu(false)
      setActionNotice({
        tone: failureCount > 0 ? 'warning' : 'success',
        message:
          failureCount > 0
            ? `Exported ${successCount} asset${successCount === 1 ? '' : 's'} with ${failureCount} failure${failureCount === 1 ? '' : 's'}.`
            : `Exported ${successCount} asset${successCount === 1 ? '' : 's'}.`,
      })
    } finally {
      setRunningAction(null)
    }
  }

  const runUploadForAssets = async (targetAssets: Asset[]) => {
    if (targetAssets.length === 0) return

    try {
      const ytStatus = await window.electron.ytStatus()
      if (!ytStatus.connected) {
        setActionNotice({
          tone: 'error',
          message: 'Connect your YouTube account in Settings before uploading.',
        })
        return
      }

      setRunningAction('upload')
      setActionNotice(null)

      const exports = (await window.electron.listExports(tripId)) as ExportRecord[]
      const latestSuccessfulByAsset = new Map<string, ExportRecord>()

      for (const record of exports) {
        if (record.sourceType !== 'asset' || record.status !== 'success' || !record.outputPath) continue
        const previous = latestSuccessfulByAsset.get(record.sourceId)
        if (!previous || previous.createdAt < record.createdAt) {
          latestSuccessfulByAsset.set(record.sourceId, record)
        }
      }

      let queuedCount = 0
      let missingExports = 0

      for (const asset of targetAssets) {
        const exportRecord = latestSuccessfulByAsset.get(asset.id)
        if (!exportRecord) {
          missingExports += 1
          continue
        }

        await window.electron.createUploadJob({
          exportId: exportRecord.id,
          title: buildUploadTitle(asset),
          description: '',
          visibility: 'unlisted',
        })
        queuedCount += 1
      }

      if (queuedCount === 0) {
        setActionNotice({
          tone: 'warning',
          message: missingExports > 0
            ? 'Upload needs exported files first. Export the selected assets, then upload.'
            : 'No assets were ready to upload.',
        })
        return
      }

      const report = await window.electron.runUploadQueue(tripId, tripName, tripDate)
      setShowActionsMenu(false)
      setActionNotice({
        tone: report.failed.length > 0 || report.skipped.length > 0 ? 'warning' : 'success',
        message:
          report.failed.length > 0 || report.skipped.length > 0
            ? `Uploaded ${report.uploaded.length}, failed ${report.failed.length}, skipped ${report.skipped.length}${missingExports > 0 ? `, ${missingExports} need export` : ''}.`
            : `Uploaded ${report.uploaded.length} asset${report.uploaded.length === 1 ? '' : 's'}${missingExports > 0 ? `, ${missingExports} still need export` : ''}.`,
      })
    } catch (err) {
      setActionNotice({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Upload failed.',
      })
    } finally {
      setRunningAction(null)
    }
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

    if (asset.originType === 'compilation') {
      onEditAsset?.(asset)
    }
  }

  const handleCardContextMenu = (asset: Asset, event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault()

    const shouldUseSelection = selectedIds.size > 1 && selectedIds.has(asset.id)
    const targetIds = shouldUseSelection ? Array.from(selectedIds) : [asset.id]

    setShowActionsMenu(false)
    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      assetIds: targetIds,
      primaryAssetId: asset.id,
    })
  }

  const handleCardMenuButton = (asset: Asset, target: HTMLElement) => {
    const shouldUseSelection = selectedIds.size > 1 && selectedIds.has(asset.id)
    const targetIds = shouldUseSelection ? Array.from(selectedIds) : [asset.id]
    const rect = target.getBoundingClientRect()

    setShowActionsMenu(false)
    setContextMenu({
      x: rect.right - 8,
      y: rect.bottom + 6,
      assetIds: targetIds,
      primaryAssetId: asset.id,
    })
  }

  const handleOpenAsset = (asset: Asset) => {
    setContextMenu(null)
    setSelectedIds(new Set([asset.id]))
    setAnchorId(asset.id)
    onSelectAsset?.(asset)
    onEditAsset?.(asset)
  }

  return (
    <div className="asset-grid-container">
      <div className="asset-grid-toolbar">
        <div className="asset-grid-filters">
          {([
            ['all', `All (${assets.length})`],
            ['raw', `Raw (${assets.filter((a) => a.kind === 'raw').length})`],
            ['highlight', `Highlights (${assets.filter((a) => a.kind === 'highlight').length})`],
            ['markedExport', `For Export (${markedForExportCount})`],
            ['markedUpload', `For Upload (${markedForUploadCount})`],
          ] as const).map(([f, label]) => (
            <button
              key={f}
              className={`asset-filter-btn ${filter === f ? 'asset-filter-btn--active' : ''}`}
              onClick={() => {
                setFilter(f)
                setActionNotice(null)
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="asset-grid-actions">
          {filter === 'markedExport' && markedForExportCount > 0 && (
            <button
              className="asset-import-btn"
              onClick={() => void runExportForAssets(assets.filter((asset) => asset.markedForExport))}
              disabled={runningAction !== null}
            >
              {runningAction === 'export' ? 'Exporting...' : 'Export Marked'}
            </button>
          )}
          {filter === 'markedUpload' && markedForUploadCount > 0 && (
            <button
              className="asset-import-btn"
              onClick={() => void runUploadForAssets(assets.filter((asset) => asset.markedForUpload))}
              disabled={runningAction !== null}
            >
              {runningAction === 'upload' ? 'Uploading...' : 'Upload Marked'}
            </button>
          )}
          <button
            className="asset-toolbar-btn"
            onClick={() => void handleCreateCompilation()}
            disabled={!canCreateCompilation}
            title={
              canCreateCompilation
                ? 'Create a compilation from the selected assets'
                : 'Select at least two assets, then create a compilation from them'
            }
          >
            New Compilation
          </button>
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
              onClick={() => {
                setContextMenu(null)
                setShowActionsMenu((prev) => !prev)
              }}
              disabled={selectedIds.size === 0 || importing}
              title="Selected asset actions"
            >
              Actions {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
            </button>
            {showActionsMenu && selectedIds.size > 0 && (
              <div ref={actionsMenuRef} className="asset-actions-menu">
                <div className="asset-actions-menu-section">Selection</div>
                <button
                  className="asset-actions-menu-btn"
                  onClick={() => {
                    void updateSelectedAssets({ kind: canMarkSelectedAsHighlight ? 'highlight' : 'raw' })
                  }}
                >
                  {canMarkSelectedAsHighlight ? 'Mark as Highlight' : 'Mark as Raw'}
                </button>
                <div className="asset-actions-menu-divider" />
                <div className="asset-actions-menu-section">Queue</div>
                <button
                  className="asset-actions-menu-btn"
                  onClick={() => {
                    void updateSelectedAssets({ markedForExport: selectedNeedsExportMark })
                  }}
                >
                  {selectedNeedsExportMark ? 'Mark for Export' : 'Clear Export Mark'}
                </button>
                <button
                  className="asset-actions-menu-btn"
                  onClick={() => {
                    void updateSelectedAssets({ markedForUpload: selectedNeedsUploadMark })
                  }}
                >
                  {selectedNeedsUploadMark ? 'Mark for Upload' : 'Clear Upload Mark'}
                </button>
                <div className="asset-actions-menu-divider" />
                <div className="asset-actions-menu-section">Run</div>
                <button
                  className="asset-actions-menu-btn"
                  onClick={() => {
                    void runExportForAssets(selectedAssets)
                  }}
                >
                  Export Selected
                </button>
                <button
                  className="asset-actions-menu-btn"
                  onClick={() => {
                    void runUploadForAssets(selectedAssets)
                  }}
                >
                  Upload Selected
                </button>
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

      {actionNotice && (
        <div className="asset-import-report">
          <span className={actionNotice.tone === 'error' ? 'text-error' : actionNotice.tone === 'warning' ? 'text-warning' : 'text-success'}>
            {actionNotice.message}
          </span>
          <button
            className="asset-import-report-close"
            onClick={() => setActionNotice(null)}
          >
            {'\u2715'}
          </button>
        </div>
      )}

      {contextMenu && contextMenuAssets.length > 0 && (
        <div
          ref={contextMenuRef}
          className="asset-actions-menu asset-context-menu"
          style={{
            top: (contextMenuPosition || { top: contextMenu.y }).top,
            left: (contextMenuPosition || { left: contextMenu.x }).left,
            visibility: contextMenuPosition ? 'visible' : 'hidden',
          }}
        >
          {contextPrimaryAsset && contextMenuAssets.length === 1 && (
            <>
              <div className="asset-actions-menu-section">Open</div>
              <button
                className="asset-actions-menu-btn"
                onClick={() => handleOpenAsset(contextPrimaryAsset)}
              >
                {contextPrimaryAsset.originType === 'compilation' ? 'Open Compilation' : 'Edit Asset'}
              </button>
              <div className="asset-actions-menu-divider" />
            </>
          )}
          <div className="asset-actions-menu-section">Selection</div>
          <button
            className="asset-actions-menu-btn"
            onClick={() => {
              void updateAssetsByIds(
                contextMenu.assetIds,
                { kind: contextCanMarkAsHighlight ? 'highlight' : 'raw' }
              )
            }}
          >
            {contextCanMarkAsHighlight ? 'Mark as Highlight' : 'Mark as Raw'}
          </button>
          <div className="asset-actions-menu-divider" />
          <div className="asset-actions-menu-section">Queue</div>
          <button
            className="asset-actions-menu-btn"
            onClick={() => {
              void updateAssetsByIds(
                contextMenu.assetIds,
                { markedForExport: contextNeedsExportMark }
              )
            }}
          >
            {contextNeedsExportMark ? 'Mark for Export' : 'Clear Export Mark'}
          </button>
          <button
            className="asset-actions-menu-btn"
            onClick={() => {
              void updateAssetsByIds(
                contextMenu.assetIds,
                { markedForUpload: contextNeedsUploadMark }
              )
            }}
          >
            {contextNeedsUploadMark ? 'Mark for Upload' : 'Clear Upload Mark'}
          </button>
          <div className="asset-actions-menu-divider" />
          <div className="asset-actions-menu-section">Run</div>
          <button
            className="asset-actions-menu-btn"
            onClick={() => {
              void runExportForAssets(contextMenuAssets)
              setContextMenu(null)
            }}
          >
            {contextMenuAssets.length > 1 ? 'Export Selection' : 'Export Asset'}
          </button>
          <button
            className="asset-actions-menu-btn"
            onClick={() => {
              void runUploadForAssets(contextMenuAssets)
              setContextMenu(null)
            }}
          >
            {contextMenuAssets.length > 1 ? 'Upload Selection' : 'Upload Asset'}
          </button>
          <button
            className="asset-actions-menu-btn asset-actions-menu-btn--danger"
            onClick={() => {
              void handleDeleteAssets(contextMenu.assetIds)
            }}
          >
            {contextMenuAssets.length > 1 ? 'Remove Selection' : 'Remove Asset'}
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
              onContextMenu={(e) => handleCardContextMenu(asset, e)}
              onOpenMenu={(target) => handleCardMenuButton(asset, target)}
              onDoubleClick={asset.originType === 'compilation' ? undefined : () => onEditAsset?.(asset)}
              thumbUrl={thumbnails[asset.id] || null}
            />
          ))}
        </div>
      )}
    </div>
  )
}
