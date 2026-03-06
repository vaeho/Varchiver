import './UploadActivityPanel.css'

export interface UploadActivityItem {
  assetId: string
  label: string
  durationLabel: string
  stage: string
  detail?: string
  progress?: number
}

interface UploadActivityPanelProps {
  title: string
  status: string
  items: UploadActivityItem[]
  collapsed: boolean
  canDismiss: boolean
  onToggleCollapsed: () => void
  onStop: () => void
  onDismiss: () => void
}

function formatStage(stage: string): string {
  return stage.replaceAll('_', ' ')
}

function shouldShowProgress(item: UploadActivityItem): boolean {
  return ['exporting', 'uploading', 'queueing'].includes(item.stage) && typeof item.progress === 'number'
}

export function UploadActivityPanel({
  title,
  status,
  items,
  collapsed,
  canDismiss,
  onToggleCollapsed,
  onStop,
  onDismiss,
}: UploadActivityPanelProps) {
  const completedCount = items.filter((item) => item.stage === 'uploaded' || item.stage === 'already_uploaded').length
  const failedCount = items.filter((item) => item.stage.startsWith('failed')).length
  const activeCount = items.filter((item) =>
    ['checking', 'exporting', 'queueing', 'queued', 'uploading'].includes(item.stage)
  ).length

  return (
    <aside className={`upload-activity ${collapsed ? 'upload-activity--collapsed' : ''}`}>
      <div className="upload-activity-header">
        <div className="upload-activity-copy">
          <strong className="upload-activity-title">{title}</strong>
          <span className="upload-activity-status">{status}</span>
        </div>
        <div className="upload-activity-actions">
          <button className="upload-activity-btn" type="button" onClick={onToggleCollapsed}>
            {collapsed ? 'Show' : 'Hide'}
          </button>
          <button className="upload-activity-btn upload-activity-btn--danger" type="button" onClick={onStop}>
            Stop
          </button>
          {canDismiss && (
            <button className="upload-activity-btn" type="button" onClick={onDismiss}>
              Close
            </button>
          )}
        </div>
      </div>

      {!collapsed && (
        <>
          <div className="upload-activity-summary">
            <span>{completedCount} done</span>
            <span>{activeCount} active</span>
            <span>{failedCount} failed</span>
          </div>
          <div className="upload-activity-list">
            {items.map((item) => (
              <div key={item.assetId} className="upload-activity-row">
                <div className="upload-activity-item-copy">
                  <span className="upload-activity-item-name">{item.label}</span>
                  <span className="upload-activity-item-meta">{item.durationLabel}</span>
                </div>
                <div className="upload-activity-item-state">
                  <span className={`upload-activity-stage upload-activity-stage--${item.stage}`}>
                    {formatStage(item.stage)}
                  </span>
                  {item.detail && <span className="upload-activity-detail">{item.detail}</span>}
                  {shouldShowProgress(item) && (
                    <div className="upload-activity-meter" aria-hidden="true">
                      <div
                        className="upload-activity-meter-fill"
                        style={{ width: `${Math.max(0, Math.min(100, item.progress ?? 0))}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </aside>
  )
}
