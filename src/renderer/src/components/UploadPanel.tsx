// Upload panel for preflight metadata and queue management
// E5-S5.2: Upload preflight
// E5-S5.3: Resumable queue + playlist automation

import { useState, useEffect } from 'react'
import './UploadPanel.css'

interface ExportRecord {
  id: string
  sourceType: string
  sourceId: string
  status: string
  outputPath: string | null
}

interface UploadPanelProps {
  tripId: string
  tripName: string
  tripDate: string | null
  exports: ExportRecord[]
}

interface QueueResult {
  uploaded: {
    jobId: string
    exportId: string
    videoId: string
    title: string
    playlistStatus: 'added' | 'not_requested' | 'failed'
    warning?: string
  }[]
  failed: { jobId: string; exportId: string; title: string; error: string; retryCount: number }[]
  skipped: { jobId: string; exportId: string; title: string; reason: string }[]
}

interface CreateUploadJobResult {
  job: {
    id: string
    exportId: string
    status: string
  }
  queueState: 'created' | 'requeued' | 'already_running' | 'already_uploaded'
}

export function UploadPanel({ tripId, tripName, tripDate, exports }: UploadPanelProps) {
  const [connected, setConnected] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [visibility, setVisibility] = useState<'unlisted' | 'private' | 'public'>('unlisted')
  const [uploading, setUploading] = useState(false)
  const [report, setReport] = useState<QueueResult | null>(null)

  useEffect(() => {
    window.electron.ytStatus().then((s: { connected: boolean }) => setConnected(s.connected))
  }, [])

  // Auto-fill title from trip
  useEffect(() => {
    const dateStr = tripDate || new Date().toISOString().split('T')[0]
    setTitle(`${dateStr} - ${tripName || 'Clip'}`)
    setDescription('')
  }, [tripName, tripDate])

  const successfulExports = exports.filter((e) => e.status === 'success' && e.outputPath)

  const handleUpload = async () => {
    if (successfulExports.length === 0) return

    setUploading(true)
    setReport(null)

    try {
      let queuedCount = 0

      // Create upload jobs for each successful export
      for (let i = 0; i < successfulExports.length; i++) {
        const exp = successfulExports[i]
        const jobTitle = successfulExports.length > 1
          ? `${title} - Clip ${i + 1}`
          : title

        const jobResult = (await window.electron.createUploadJob({
          exportId: exp.id,
          title: jobTitle,
          description,
          visibility,
        })) as CreateUploadJobResult

        if (jobResult.queueState === 'created' || jobResult.queueState === 'requeued') {
          queuedCount += 1
        }
      }

      if (queuedCount === 0) {
        setReport({
          uploaded: [],
          failed: [],
          skipped: [],
        })
        return
      }

      // Run the queue
      const result = await window.electron.runUploadQueue(tripId, tripName, tripDate)
      setReport(result)
    } catch (err) {
      setReport({
        uploaded: [],
        failed: [{
          jobId: 'unknown',
          exportId: 'unknown',
          title: 'Upload',
          error: err instanceof Error ? err.message : 'Upload failed',
          retryCount: 0,
        }],
        skipped: [],
      })
    } finally {
      setUploading(false)
    }
  }

  const handleRetryAll = async () => {
    setUploading(true)
    try {
      const result = await window.electron.runUploadQueue(tripId, tripName, tripDate)
      setReport(result)
    } finally {
      setUploading(false)
    }
  }

  if (!connected) {
    return (
      <div className="upload-panel">
        <div className="upload-panel-title">Upload to YouTube</div>
        <div className="upload-not-connected">
          Connect your YouTube account in Settings to upload
        </div>
      </div>
    )
  }

  return (
    <div className="upload-panel">
      <div className="upload-panel-title">Upload to YouTube</div>

      <div className="upload-field">
        <label>Title</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Video title"
        />
      </div>

      <div className="upload-field">
        <label>Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional description"
        />
      </div>

      <div className="upload-field">
        <label>Visibility</label>
        <select
          value={visibility}
          onChange={(e) => setVisibility(e.target.value as 'unlisted' | 'private' | 'public')}
        >
          <option value="unlisted">Unlisted</option>
          <option value="private">Private</option>
          <option value="public">Public</option>
        </select>
      </div>

      <button
        className="upload-run-btn"
        onClick={handleUpload}
        disabled={uploading || successfulExports.length === 0}
      >
        {uploading
          ? 'Uploading...'
          : `Upload ${successfulExports.length} Export${successfulExports.length !== 1 ? 's' : ''}`}
      </button>

      {successfulExports.length === 0 && (
        <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginTop: 4, textAlign: 'center' }}>
          Export clips first to enable upload
        </div>
      )}

      {report && (
        <div className="upload-report">
          <div className="upload-report-title">Upload Report</div>
          <div className="upload-report-row">
            <span className="upload-report-success">
              Uploaded: {report.uploaded.length}
            </span>
          </div>
          {report.failed.length > 0 && (
            <div className="upload-report-row">
              <span className="upload-report-failed">
                Failed: {report.failed.length}
              </span>
            </div>
          )}
          {report.skipped.length > 0 && (
            <div className="upload-report-row">
              <span className="upload-report-skipped">
                Skipped: {report.skipped.length}
              </span>
            </div>
          )}

          {(report.failed.length > 0 || report.skipped.length > 0) && (
            <div className="upload-report-details">
              {report.failed.map((f, i) => (
                <div key={i} className="upload-report-detail upload-report-failed">
                  Failed: {f.error}
                </div>
              ))}
              {report.skipped.map((s, i) => (
                <div key={i} className="upload-report-detail upload-report-skipped">
                  Skipped: {s.reason}
                </div>
              ))}
            </div>
          )}

          {report.failed.length > 0 && (
            <button className="upload-retry-btn" onClick={handleRetryAll} disabled={uploading}>
              Retry All Failed
            </button>
          )}
        </div>
      )}
    </div>
  )
}
