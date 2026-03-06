import { useCallback, useState } from 'react'
import { ThemeProvider } from './theme/ThemeProvider'
import { Shell } from './components/Shell'
import { TripList } from './components/TripList'
import { SettingsPanel } from './components/SettingsPanel'
import { AssetGrid } from './components/AssetGrid'
import { AssetInspector } from './components/AssetInspector'
import { ClipEditor } from './components/ClipEditor'
import { CompilationEditor } from './components/CompilationEditor'

interface Trip {
  id: string
  name: string
  date: string | null
  createdAt: string
}

interface SelectedAsset {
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

interface EditingContext {
  type: 'clip' | 'compilation'
  asset: SelectedAsset
  initialClipId: string | null
}

interface SequenceRecord {
  id: string
  assetId: string | null
}

function CanvasPlaceholder() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        color: 'var(--color-text-tertiary)',
        fontSize: 14,
      }}
    >
      <p>Select a trip to view media</p>
    </div>
  )
}

export function App(): React.ReactElement {
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null)
  const [selectedAsset, setSelectedAsset] = useState<SelectedAsset | null>(null)
  const [editingContext, setEditingContext] = useState<EditingContext | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [gridRefreshKey, setGridRefreshKey] = useState(0)
  const [tripCreateToggleSignal, setTripCreateToggleSignal] = useState(0)
  const [isTripCreateVisible, setIsTripCreateVisible] = useState(false)

  const handleSelectTrip = useCallback((trip: Trip | null) => {
    setSelectedTrip(trip)
    setSelectedAsset(null)
    setEditingContext(null)
  }, [])

  const handleSelectAsset = useCallback((asset: SelectedAsset | null) => {
    setSelectedAsset(asset)
  }, [])

  const handleEditAsset = async (asset: SelectedAsset) => {
    setSelectedAsset(asset)

    if (asset.originType === 'compilation') {
      setEditingContext({ type: 'compilation', asset, initialClipId: null })
      return
    }

    if (asset.originType === 'clip' && asset.sourceAssetId && asset.clipId) {
      const sourceAsset = (await window.electron.getAsset(asset.sourceAssetId)) as SelectedAsset | null
      if (sourceAsset) {
        setEditingContext({ type: 'clip', asset: sourceAsset, initialClipId: asset.clipId })
        return
      }
    }

    setEditingContext({ type: 'clip', asset, initialClipId: asset.clipId })
  }

  const handleBackToGrid = () => {
    setEditingContext(null)
  }

  const refreshGrid = () => setGridRefreshKey((k) => k + 1)

  const handleClipsChanged = async () => {
    refreshGrid()

    if (selectedAsset?.id) {
      const freshAsset = (await window.electron.getAsset(selectedAsset.id)) as SelectedAsset | null
      setSelectedAsset(freshAsset)
    }
  }

  const handleCompilationChanged = async (assetId: string) => {
    refreshGrid()

    const freshAsset = (await window.electron.getAsset(assetId)) as SelectedAsset | null
    if (!freshAsset) return

    setSelectedAsset(freshAsset)
    setEditingContext((prev) =>
      prev?.type === 'compilation' && prev.asset.id === assetId
        ? { ...prev, asset: freshAsset }
        : prev
    )
  }

  const handleDeleteAsset = async (assetId: string) => {
    await window.electron.deleteAsset(assetId)
    if (selectedAsset?.id === assetId) {
      setSelectedAsset(null)
    }
    if (editingContext?.asset.id === assetId) {
      setEditingContext(null)
    }
    refreshGrid()
  }

  const handleToggleKind = async (assetId: string, newKind: 'raw' | 'highlight') => {
    await window.electron.updateAssetKind(assetId, newKind)
    if (selectedAsset?.id === assetId) {
      setSelectedAsset((prev) => (prev ? { ...prev, kind: newKind } : null))
    }
    refreshGrid()
  }

  const handleToggleMarkedForExport = async (assetId: string, nextValue: boolean) => {
    await window.electron.updateAsset(assetId, { markedForExport: nextValue })
    if (selectedAsset?.id === assetId) {
      setSelectedAsset((prev) => (prev ? { ...prev, markedForExport: nextValue } : null))
    }
    refreshGrid()
  }

  const handleToggleMarkedForUpload = async (assetId: string, nextValue: boolean) => {
    await window.electron.updateAsset(assetId, { markedForUpload: nextValue })
    if (selectedAsset?.id === assetId) {
      setSelectedAsset((prev) => (prev ? { ...prev, markedForUpload: nextValue } : null))
    }
    refreshGrid()
  }

  const handleRenameAsset = async (assetId: string, nextName: string) => {
    const normalizedName = nextName.trim()

    if (selectedAsset?.originType === 'compilation') {
      const sequences = (await window.electron.listSequences(selectedAsset.tripId)) as SequenceRecord[]
      const linkedSequence = sequences.find((sequence) => sequence.assetId === assetId)
      if (linkedSequence && normalizedName) {
        await window.electron.updateSequence(linkedSequence.id, normalizedName)
      } else {
        await window.electron.updateAsset(assetId, { name: normalizedName || null })
      }
    } else {
      await window.electron.updateAsset(assetId, { name: normalizedName || null })
    }

    if (selectedAsset?.id === assetId) {
      setSelectedAsset((prev) => (prev ? { ...prev, name: normalizedName || null } : null))
    }
    setEditingContext((prev) =>
      prev?.asset.id === assetId
        ? {
            ...prev,
            asset: { ...prev.asset, name: normalizedName || null },
          }
        : prev
    )
    refreshGrid()
  }

  const handleRelink = async (assetId: string) => {
    const relinkTargetId =
      selectedAsset?.originType === 'clip' && selectedAsset.sourceAssetId
        ? selectedAsset.sourceAssetId
        : assetId

    const result = await window.electron.relinkAsset(relinkTargetId)
    if (result.success && selectedAsset?.id === assetId) {
      setSelectedAsset((prev) => (prev ? { ...prev, status: 'ready' } : null))
    }
    refreshGrid()
  }

  const canvasContent = (() => {
    if (!selectedTrip) return <CanvasPlaceholder />

    if (editingContext) {
      if (editingContext.type === 'compilation') {
        return (
          <CompilationEditor
            asset={selectedAsset?.id === editingContext.asset.id ? selectedAsset : editingContext.asset}
            onBack={handleBackToGrid}
            onCompilationChanged={handleCompilationChanged}
          />
        )
      }

      return (
        <ClipEditor
          asset={editingContext.asset}
          onBack={handleBackToGrid}
          onClipsChanged={handleClipsChanged}
          initialSelectedClipId={editingContext.initialClipId}
        />
      )
    }

    return (
      <AssetGrid
        tripId={selectedTrip.id}
        tripName={selectedTrip.name}
        tripDate={selectedTrip.date}
        onSelectAsset={handleSelectAsset}
        onEditAsset={(asset) => void handleEditAsset(asset)}
        selectedAssetId={selectedAsset?.id ?? null}
        refreshKey={gridRefreshKey}
      />
    )
  })()

  const inspectorContent = (
    <AssetInspector
      asset={selectedAsset}
      onDelete={handleDeleteAsset}
      onToggleKind={handleToggleKind}
      onToggleMarkedForExport={handleToggleMarkedForExport}
      onToggleMarkedForUpload={handleToggleMarkedForUpload}
      onRename={handleRenameAsset}
      onRelink={handleRelink}
      onEdit={
        selectedAsset && selectedAsset.originType !== 'compilation'
          ? () => void handleEditAsset(selectedAsset)
          : undefined
      }
    />
  )

  return (
    <ThemeProvider defaultMode="dark">
      <Shell
        library={
          <TripList
            onSelectTrip={handleSelectTrip}
            selectedTripId={selectedTrip?.id ?? null}
            createToggleSignal={tripCreateToggleSignal}
            onCreateVisibilityChange={setIsTripCreateVisible}
          />
        }
        canvas={canvasContent}
        inspector={inspectorContent}
        libraryHeaderAction={({ isLibraryCollapsed, setLibraryCollapsed }) => (
          <button
            className="shell-panel-header-icon"
            onClick={() => {
              if (isLibraryCollapsed) {
                setLibraryCollapsed(false)
              }
              setTripCreateToggleSignal((value) => value + 1)
            }}
            title={
              isLibraryCollapsed
                ? 'Expand library'
                : isTripCreateVisible
                  ? 'Close trip form'
                  : 'Create new trip'
            }
            aria-label={
              isLibraryCollapsed
                ? 'Expand library'
                : isTripCreateVisible
                  ? 'Close trip form'
                  : 'Create new trip'
            }
          >
            {isTripCreateVisible && !isLibraryCollapsed ? '\u2715' : '+'}
          </button>
        )}
        onOpenSettings={() => setShowSettings(true)}
      />
      <SettingsPanel visible={showSettings} onClose={() => setShowSettings(false)} />
    </ThemeProvider>
  )
}
