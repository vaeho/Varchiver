import { useState } from 'react'
import { ThemeProvider } from './theme/ThemeProvider'
import { Shell } from './components/Shell'
import { TripList } from './components/TripList'
import { SettingsPanel } from './components/SettingsPanel'
import { AssetGrid } from './components/AssetGrid'
import { AssetInspector } from './components/AssetInspector'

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
  const [showSettings, setShowSettings] = useState(false)
  const [gridRefreshKey, setGridRefreshKey] = useState(0)

  const handleSelectTrip = (trip: Trip | null) => {
    setSelectedTrip(trip)
    setSelectedAsset(null)
  }

  const handleSelectAsset = (asset: unknown) => {
    setSelectedAsset(asset as SelectedAsset)
  }

  const refreshGrid = () => setGridRefreshKey((k) => k + 1)

  const handleDeleteAsset = async (assetId: string) => {
    await window.electron.deleteAsset(assetId)
    if (selectedAsset?.id === assetId) {
      setSelectedAsset(null)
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

  return (
    <ThemeProvider defaultMode="dark">
      <Shell
        library={
          <TripList
            onSelectTrip={handleSelectTrip}
            selectedTripId={selectedTrip?.id ?? null}
          />
        }
        canvas={
          selectedTrip ? (
            <AssetGrid
              tripId={selectedTrip.id}
              onSelectAsset={handleSelectAsset}
              selectedAssetId={selectedAsset?.id ?? null}
              refreshKey={gridRefreshKey}
            />
          ) : (
            <CanvasPlaceholder />
          )
        }
        inspector={
          <AssetInspector
            asset={selectedAsset}
            onDelete={handleDeleteAsset}
            onToggleKind={handleToggleKind}
            onRelink={handleRelink}
          />
        }
        onOpenSettings={() => setShowSettings(true)}
      />
      <SettingsPanel visible={showSettings} onClose={() => setShowSettings(false)} />
    </ThemeProvider>
  )
}
