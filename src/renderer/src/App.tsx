import { useState, useEffect } from 'react'
import type { AppInfo, WorkerHealthResponse } from '../../shared/types'

export function App(): React.ReactElement {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null)
  const [workerHealth, setWorkerHealth] = useState<WorkerHealthResponse | null>(null)
  const [ffprobeOk, setFfprobeOk] = useState<boolean | null>(null)

  useEffect(() => {
    window.electron.getAppInfo().then(setAppInfo)
    window.electron.getWorkerHealth().then(setWorkerHealth)
  }, [])

  return (
    <div className="app">
      <div className="app-shell">
        <div className="titlebar-drag" />
        <div className="panels">
          <aside className="panel panel-library">
            <div className="panel-header">Library</div>
            <div className="panel-content">
              <p className="placeholder-text">Trip list will appear here</p>
            </div>
          </aside>
          <main className="panel panel-canvas">
            <div className="panel-header">Canvas</div>
            <div className="panel-content">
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
                    {workerHealth ? `${workerHealth.status} (${workerHealth.uptime}ms)` : 'checking...'}
                  </span>
                </div>
                <div className="status-section">
                  <span className="status-label">Database</span>
                  <span className={`status-value ${appInfo ? 'status-ok' : 'status-pending'}`}>
                    {appInfo ? 'connected' : 'checking...'}
                  </span>
                </div>
              </div>
            </div>
          </main>
          <aside className="panel panel-inspector">
            <div className="panel-header">Inspector</div>
            <div className="panel-content">
              <p className="placeholder-text">Properties will appear here</p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
