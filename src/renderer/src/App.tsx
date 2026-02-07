import { useState } from 'react'
import { ThemeProvider } from './theme/ThemeProvider'
import { Shell } from './components/Shell'
import { TripList } from './components/TripList'
import { SettingsPanel } from './components/SettingsPanel'
import { AssetGrid } from './components/AssetGrid'
import { AssetInspector } from './components/AssetInspector'
import { ClipEditor } from './components/ClipEditor'
import { SequencePanel } from './components/SequencePanel'

interface Trip {
  id: string
  name: string
  date: string | null
  createdAt: string
}

interface SelectedAsset {
  id: string
  tripId: string
  kind: 'raw' | 'highlight'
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
  proxyPath: string | null
  proxyStatus: string
}

interface Clip {
  id: string
  assetId: string
  startMs: number
  endMs: number
  audioMode: string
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
  const [editingAsset, setEditingAsset] = useState<SelectedAsset | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [gridRefreshKey, setGridRefreshKey] = useState(0)
  const [clipsRefreshKey, setClipsRefreshKey] = useState(0)
  const [allClips, setAllClips] = useState<Clip[]>([])

  const handleSelectTrip = (trip: Trip | null) => {
    setSelectedTrip(trip)
    setSelectedAsset(null)
    setEditingAsset(null)
    setAllClips([])
  }

  const handleSelectAsset = (asset: unknown) => {
    setSelectedAsset(asset as SelectedAsset)
  }

  const handleEditAsset = (asset: unknown) => {
    const a = asset as SelectedAsset
    setEditingAsset(a)
    setSelectedAsset(a)
  }

  const handleBackToGrid = () => {
    setEditingAsset(null)
  }

  const refreshGrid = () => setGridRefreshKey((k) => k + 1)

  const handleClipsChanged = () => {
    setClipsRefreshKey((k) => k + 1)
    // Reload all clips for the current trip's assets
    loadAllClips()
  }

  const loadAllClips = async () => {
    if (!selectedTrip) return
    // Get all assets for the trip, then get clips for each
    const assets = (await window.electron.listAssets(selectedTrip.id)) as SelectedAsset[]
    const all: Clip[] = []
    for (const asset of assets) {
      const clips = (await window.electron.listClips(asset.id)) as Clip[]
      all.push(...clips)
    }
    setAllClips(all)
  }

  const handleDeleteAsset = async (assetId: string) => {
    await window.electron.deleteAsset(assetId)
    if (selectedAsset?.id === assetId) {
      setSelectedAsset(null)
    }
    if (editingAsset?.id === assetId) {
      setEditingAsset(null)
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

  const handleRelink = async (assetId: string) => {
    const result = await window.electron.relinkAsset(assetId)
    if (result.success && selectedAsset?.id === assetId) {
      setSelectedAsset((prev) => (prev ? { ...prev, status: 'ready' } : null))
    }
    refreshGrid()
  }

  const canvasContent = (() => {
    if (!selectedTrip) return <CanvasPlaceholder />

    if (editingAsset) {
      return (
        <ClipEditor
          asset={editingAsset}
          onBack={handleBackToGrid}
          onClipsChanged={handleClipsChanged}
        />
      )
    }

    return (
      <AssetGrid
        tripId={selectedTrip.id}
        onSelectAsset={handleSelectAsset}
        onEditAsset={handleEditAsset}
        selectedAssetId={selectedAsset?.id ?? null}
        refreshKey={gridRefreshKey}
      />
    )
  })()

  const inspectorContent = (() => {
    if (editingAsset && selectedTrip) {
      return (
        <SequencePanel
          tripId={selectedTrip.id}
          clips={allClips}
          refreshKey={clipsRefreshKey}
        />
      )
    }

    return (
      <AssetInspector
        asset={selectedAsset}
        onDelete={handleDeleteAsset}
        onToggleKind={handleToggleKind}
        onRelink={handleRelink}
        onEdit={selectedAsset ? () => handleEditAsset(selectedAsset) : undefined}
      />
    )
  })()

  return (
    <ThemeProvider defaultMode="dark">
      <Shell
        library={
          <TripList
            onSelectTrip={handleSelectTrip}
            selectedTripId={selectedTrip?.id ?? null}
          />
        }
        canvas={canvasContent}
        inspector={inspectorContent}
        onOpenSettings={() => setShowSettings(true)}
      />
      <SettingsPanel visible={showSettings} onClose={() => setShowSettings(false)} />
    </ThemeProvider>
  )
}
