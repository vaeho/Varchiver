import { useState, useEffect } from 'react'
import { ThemeProvider } from './theme/ThemeProvider'
import { Shell } from './components/Shell'
import { TripList } from './components/TripList'
import { SettingsPanel } from './components/SettingsPanel'
import type { AppInfo, WorkerHealthResponse } from '../../shared/types'

interface Trip {
  id: string
  name: string
  date: string | null
  createdAt: string
}

function CanvasContent({ selectedTrip }: { selectedTrip: Trip | null }) {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null)
  const [workerHealth, setWorkerHealth] = useState<WorkerHealthResponse | null>(null)

  useEffect(() => {
    window.electron.getAppInfo().then(setAppInfo)
    window.electron.getWorkerHealth().then(setWorkerHealth)
  }, [])

  return (
    <div style={{ padding: 16 }}>
      {selectedTrip ? (
        <div className="status-card">
          <h1 className="app-title">{selectedTrip.name}</h1>
          {selectedTrip.date && (
            <div className="status-section">
              <span className="status-label">Date</span>
              <span className="status-value">{selectedTrip.date}</span>
            </div>
          )}
          <div className="status-section">
            <span className="status-label">Created</span>
            <span className="status-value">{selectedTrip.createdAt}</span>
          </div>
          <p className="placeholder-text" style={{ paddingTop: 16 }}>
            Import media to get started
          </p>
        </div>
      ) : (
        <div className="status-card">
          <h1 className="app-title">Varchiver</h1>
          {appInfo && (
            <div className="status-section">
              <span className="status-label">Version</span>
              <span className="status-value">{appInfo.version}</span>
            </div>
          )}
          {appInfo && (
            <div className="status-section">
              <span className="status-label">Platform</span>
              <span className="status-value">{appInfo.platform}</span>
            </div>
          )}
          <div className="status-section">
            <span className="status-label">Worker</span>
            <span
              className={`status-value ${workerHealth?.status === 'idle' ? 'status-ok' : 'status-pending'}`}
            >
              {workerHealth
                ? `${workerHealth.status} (${workerHealth.uptime}ms)`
                : 'checking...'}
            </span>
          </div>
          <div className="status-section">
            <span className="status-label">Database</span>
            <span className={`status-value ${appInfo ? 'status-ok' : 'status-pending'}`}>
              {appInfo ? 'connected' : 'checking...'}
            </span>
          </div>
          {appInfo && (
            <div className="status-section">
              <span className="status-label">Data path</span>
              <span className="status-value" style={{ fontSize: 11 }}>
                {appInfo.dataPath}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function InspectorContent({ selectedTrip }: { selectedTrip: Trip | null }) {
  if (!selectedTrip) {
    return <p className="placeholder-text">Select a trip to view details</p>
  }

  return (
    <div style={{ padding: 12 }}>
      <div className="status-section">
        <span className="status-label">ID</span>
        <span className="status-value" style={{ fontSize: 10 }}>
          {selectedTrip.id.slice(0, 8)}
        </span>
      </div>
      <div className="status-section">
        <span className="status-label">Name</span>
        <span className="status-value">{selectedTrip.name}</span>
      </div>
    </div>
  )
}

export function App(): React.ReactElement {
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null)
  const [showSettings, setShowSettings] = useState(false)

  return (
    <ThemeProvider defaultMode="dark">
      <Shell
        library={
          <TripList
            onSelectTrip={setSelectedTrip}
            selectedTripId={selectedTrip?.id ?? null}
          />
        }
        canvas={<CanvasContent selectedTrip={selectedTrip} />}
        inspector={<InspectorContent selectedTrip={selectedTrip} />}
        onOpenSettings={() => setShowSettings(true)}
      />
      <SettingsPanel visible={showSettings} onClose={() => setShowSettings(false)} />
    </ThemeProvider>
  )
}
