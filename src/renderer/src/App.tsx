import { useState, useEffect } from 'react'
import { ThemeProvider } from './theme/ThemeProvider'
import { Shell } from './components/Shell'
import type { AppInfo, WorkerHealthResponse } from '../../shared/types'

function CanvasContent() {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null)
  const [workerHealth, setWorkerHealth] = useState<WorkerHealthResponse | null>(null)

  useEffect(() => {
    window.electron.getAppInfo().then(setAppInfo)
    window.electron.getWorkerHealth().then(setWorkerHealth)
  }, [])

  return (
    <div style={{ padding: 16 }}>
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
    </div>
  )
}

function LibraryContent() {
  return <p className="placeholder-text">Trips will appear here</p>
}

function InspectorContent() {
  return <p className="placeholder-text">Properties will appear here</p>
}

export function App(): React.ReactElement {
  return (
    <ThemeProvider defaultMode="dark">
      <Shell
        library={<LibraryContent />}
        canvas={<CanvasContent />}
        inspector={<InspectorContent />}
      />
    </ThemeProvider>
  )
}
