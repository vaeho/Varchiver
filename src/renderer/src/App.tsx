import { useCallback, useEffect, useRef, useState } from 'react'
import { ThemeProvider } from './theme/ThemeProvider'
import { Shell } from './components/Shell'
import { TripList } from './components/TripList'
import { SettingsPanel } from './components/SettingsPanel'
import { AssetGrid } from './components/AssetGrid'
import { AssetInspector } from './components/AssetInspector'
import { ClipEditor } from './components/ClipEditor'
import { CompilationEditor } from './components/CompilationEditor'
import { UploadPreflightDialog, type UploadLaunchRequest } from './components/UploadPreflightDialog'
import { UploadActivityPanel } from './components/UploadActivityPanel'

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
  uploadedToYoutube: boolean
  youtubeVideoId: string | null
  youtubePlaylistId: string | null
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

interface AssetMutation {
  nonce: number
  type: 'patch' | 'remove'
  ids: string[]
  changes?: Partial<SelectedAsset>
}

interface ExportRecord {
  id: string
  sourceType: string
  sourceId: string
  presetId: string
  resolution: string | null
  videoCodec: string | null
  audioCodec: string | null
  bitrateKbps: number | null
  fps: number | null
  container: string | null
  status: string
  outputPath: string | null
  outputExists: boolean
  progress: number
  errorMessage: string | null
  createdAt: string
}

interface UploadJobRecord {
  id: string
  exportId: string
  youtubeVideoId?: string | null
  createdAt: string
  status: 'queued' | 'running' | 'success' | 'failed' | 'paused' | 'skipped'
  skipReason: string | null
  errorMessage: string | null
  progress: number
  uploadedBytes: number | null
  totalBytes: number | null
  runtimeState: 'starting' | 'uploading' | null
}

interface VideoStatusRecord {
  videoId: string
  uploadStatus: string | null
  processingStatus: string | null
  rejectionReason: string | null
  failureReason: string | null
}

interface UploadActivityItemState {
  assetId: string
  label: string
  durationLabel: string
  stage:
    | 'pending'
    | 'checking'
    | 'exporting'
    | 'queueing'
    | 'queued'
    | 'uploading'
    | 'processing'
    | 'uploaded'
    | 'already_running'
    | 'already_uploaded'
    | 'failed_export'
    | 'failed_queue'
    | 'failed_upload'
    | 'stopped'
  detail?: string
  exportId?: string | null
  progress?: number
}

interface UploadActivityState {
  tripId: string
  title: string
  status: string
  collapsed: boolean
  canDismiss: boolean
  items: UploadActivityItemState[]
}

function formatDuration(ms: number): string {
  if (ms <= 0) return '0:00'
  const totalSec = Math.floor(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${min}:${sec.toString().padStart(2, '0')}`
}

function buildUploadAssetLabel(asset: SelectedAsset): string {
  if (asset.name?.trim()) return asset.name.trim()
  const fileName = asset.sourcePath.split('/').pop() || asset.sourcePath.split('\\').pop() || ''
  if (asset.originType === 'clip' && asset.startMs !== null && asset.endMs !== null) {
    return `${fileName} (${formatDuration(asset.startMs)} - ${formatDuration(asset.endMs)})`
  }
  return fileName
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unitIndex = 0
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex += 1
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`
}

function confirmReupload(label: string): boolean {
  return window.confirm(`"${label}" was already uploaded to YouTube.\n\nDo you want to upload it again?`)
}

function getPreferredUploadJob(jobs: UploadJobRecord[], exportId: string): UploadJobRecord | undefined {
  const matchingJobs = jobs.filter((job) => job.exportId === exportId)
  if (matchingJobs.length === 0) return undefined

  const statusPriority: Record<UploadJobRecord['status'], number> = {
    running: 6,
    queued: 5,
    failed: 4,
    paused: 3,
    skipped: 2,
    success: 1,
  }

  return [...matchingJobs].sort((left, right) => {
    const priorityDelta = statusPriority[right.status] - statusPriority[left.status]
    if (priorityDelta !== 0) return priorityDelta
    return right.createdAt.localeCompare(left.createdAt)
  })[0]
}

function matchesRequestedExport(record: ExportRecord, assetId: string, request: UploadLaunchRequest): boolean {
  return (
    record.sourceType === 'asset' &&
    record.sourceId === assetId &&
    record.status === 'success' &&
    Boolean(record.outputPath) &&
    record.outputExists &&
    record.presetId === request.presetId &&
    (record.resolution || null) === request.resolution &&
    (record.videoCodec || null) === request.videoCodec &&
    (record.audioCodec || null) === request.audioCodec &&
    (record.bitrateKbps || null) === request.bitrateKbps &&
    (record.fps || null) === request.fps &&
    (record.container || 'mp4') === 'mp4'
  )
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
  const [assetMutation, setAssetMutation] = useState<AssetMutation | null>(null)
  const [uploadRequest, setUploadRequest] = useState<SelectedAsset[] | null>(null)
  const [uploadActivity, setUploadActivity] = useState<UploadActivityState | null>(null)
  const uploadCancelledRef = useRef(false)
  const uploadPollRef = useRef<number | null>(null)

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
  const pushAssetPatch = useCallback((ids: string[], changes: Partial<SelectedAsset>) => {
    setAssetMutation({
      nonce: Date.now() + Math.random(),
      type: 'patch',
      ids,
      changes,
    })
  }, [])

  const pushAssetRemoval = useCallback((ids: string[]) => {
    setAssetMutation({
      nonce: Date.now() + Math.random(),
      type: 'remove',
      ids,
    })
  }, [])

  const updateUploadActivityItems = useCallback((
    assetIds: string[],
    changes: Partial<UploadActivityItemState> | ((item: UploadActivityItemState) => Partial<UploadActivityItemState>)
  ) => {
    setUploadActivity((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        items: prev.items.map((item) => {
          if (!assetIds.includes(item.assetId)) return item
          const nextChanges = typeof changes === 'function' ? changes(item) : changes
          return { ...item, ...nextChanges }
        }),
      }
    })
  }, [])

  const stopUploadPolling = useCallback(() => {
    if (uploadPollRef.current !== null) {
      window.clearInterval(uploadPollRef.current)
      uploadPollRef.current = null
    }
  }, [])

  const refreshSelectedAsset = useCallback(async () => {
    if (!selectedAsset?.id) return
    const freshAsset = (await window.electron.getAsset(selectedAsset.id)) as SelectedAsset | null
    setSelectedAsset(freshAsset)
  }, [selectedAsset?.id])

  const refreshAssetsAfterUpload = useCallback(async () => {
    refreshGrid()
    await refreshSelectedAsset()
  }, [refreshSelectedAsset])

  const syncUploadActivityFromJobs = useCallback(async (tripId: string) => {
    const [jobs, exports] = await Promise.all([
      window.electron.listUploads(tripId) as Promise<UploadJobRecord[]>,
      window.electron.listExports(tripId) as Promise<ExportRecord[]>,
    ])

    setUploadActivity((prev) => {
      if (!prev || prev.tripId !== tripId) return prev

      const hasRunningJob = jobs.some((job) => job.status === 'running')
      const hasQueuedJob = jobs.some((job) => job.status === 'queued')

      const items: UploadActivityItemState[] = prev.items.map((item) => {
        if (!item.exportId) return item
        const exportRecord = exports.find((candidate) => candidate.id === item.exportId)
        const job = getPreferredUploadJob(jobs, item.exportId)

        if (exportRecord?.status === 'running') {
          const progress = Math.max(0, Math.min(100, exportRecord.progress || 0))
          return {
            ...item,
            stage: 'exporting',
            progress,
            detail: `Exporting ${Math.round(progress)}%`,
          }
        }

        if (exportRecord?.status === 'failed' && !job) {
          return {
            ...item,
            stage: 'failed_export',
            progress: 0,
            detail: exportRecord.errorMessage || 'Export failed.',
          }
        }

        if (!job) {
          if (exportRecord?.status === 'success') {
            return {
              ...item,
              stage: 'queueing',
              progress: 100,
              detail: 'Export ready. Finalizing upload queue...',
            }
          }
          return item
        }

        if (job.status === 'running') {
          const progress = Math.max(0, Math.min(100, job.progress || 0))
          const transferDetail =
            job.uploadedBytes !== null && job.totalBytes
              ? `${formatBytes(job.uploadedBytes)} of ${formatBytes(job.totalBytes)}`
              : null
          const detail =
            job.runtimeState === 'starting'
              ? 'Starting YouTube upload...'
              : transferDetail
                ? `Uploading ${Math.round(progress)}% · ${transferDetail}`
                : `Uploading ${Math.round(progress)}%`

          return { ...item, stage: 'uploading', progress, detail }
        }
        if (job.status === 'queued') {
          return {
            ...item,
            stage: 'queued',
            progress: 0,
            detail: hasRunningJob
              ? 'Waiting for the current upload to finish.'
              : 'Waiting for YouTube upload startup.',
          }
        }
        if (job.status === 'success') {
          return { ...item, stage: 'uploaded', progress: 100, detail: 'Uploaded to YouTube.' }
        }
        if (job.status === 'failed') {
          return {
            ...item,
            stage: 'failed_upload',
            progress: 0,
            detail: job.errorMessage || 'Upload failed.',
          }
        }
        if (job.status === 'paused' || job.status === 'skipped') {
          return {
            ...item,
            stage: 'stopped',
            progress: 0,
            detail: job.skipReason || 'Upload stopped.',
          }
        }

        return item
      })

      let status = prev.status
      const hasExportingItem = items.some((item) => item.stage === 'exporting')
      const hasUploadingItem = items.some((item) => item.stage === 'uploading')

      if (hasExportingItem && hasUploadingItem) {
        status = 'Exporting and uploading in the background.'
      } else if (hasExportingItem) {
        status = 'Preparing exports in the background.'
      } else if (hasRunningJob || hasUploadingItem) {
        status = 'Uploading in the background.'
      } else if (hasQueuedJob) {
        status = 'Starting the YouTube upload queue...'
      }

      return { ...prev, items, status }
    })
  }, [])

  useEffect(() => () => {
    stopUploadPolling()
  }, [stopUploadPolling])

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
    pushAssetRemoval([assetId])
  }

  const handleToggleKind = async (assetId: string, newKind: 'raw' | 'highlight') => {
    await window.electron.updateAssetKind(assetId, newKind)
    if (selectedAsset?.id === assetId) {
      setSelectedAsset((prev) => (prev ? { ...prev, kind: newKind } : null))
    }
    pushAssetPatch([assetId], { kind: newKind })
  }

  const handleToggleMarkedForExport = async (assetId: string, nextValue: boolean) => {
    await window.electron.updateAsset(assetId, { markedForExport: nextValue })
    if (selectedAsset?.id === assetId) {
      setSelectedAsset((prev) => (prev ? { ...prev, markedForExport: nextValue } : null))
    }
    pushAssetPatch([assetId], { markedForExport: nextValue })
  }

  const handleToggleMarkedForUpload = async (assetId: string, nextValue: boolean) => {
    await window.electron.updateAsset(assetId, { markedForUpload: nextValue })
    if (selectedAsset?.id === assetId) {
      setSelectedAsset((prev) => (prev ? { ...prev, markedForUpload: nextValue } : null))
    }
    pushAssetPatch([assetId], { markedForUpload: nextValue })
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
    pushAssetPatch([assetId], { name: normalizedName || null })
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
    if (result.success) {
      pushAssetPatch([assetId], { status: 'ready' })
    }
  }

  const handleExportAsset = async (assetId: string) => {
    if (!selectedTrip) return

    const result = await window.electron.runExport(selectedTrip.id, {
      sourceType: 'asset',
      sourceId: assetId,
      presetId: 'balanced',
    } as never)

    if (!result.success) {
      throw new Error(result.error || 'Export failed.')
    }
  }

  const handleRequestUpload = useCallback((assets: SelectedAsset[]) => {
    if (assets.length === 0) return
    setUploadRequest(assets)
  }, [])

  const handleStartUploadBatch = useCallback(async (request: UploadLaunchRequest) => {
    if (!selectedTrip || !uploadRequest || uploadRequest.length === 0) {
      return
    }

    const batchAssets = [...uploadRequest]
    const trip = selectedTrip

    uploadCancelledRef.current = false
    stopUploadPolling()
    setUploadActivity({
      tripId: trip.id,
      title: `Upload ${trip.name}`,
      status: 'Preparing exports in the background.',
      collapsed: false,
      canDismiss: false,
      items: batchAssets.map((asset) => ({
        assetId: asset.id,
        label: buildUploadAssetLabel(asset),
        durationLabel: formatDuration(asset.durationMs),
        stage: 'pending',
        })),
    })
    void syncUploadActivityFromJobs(trip.id)
    uploadPollRef.current = window.setInterval(() => {
      void syncUploadActivityFromJobs(trip.id)
    }, 1000)

    void (async () => {
      let queuedUploads = 0
      let queueRunPromise: Promise<unknown> | null = null

      const ensureQueueRunning = () => {
        if (queueRunPromise) return

        setUploadActivity((prev) =>
          prev
            ? {
                ...prev,
                status: 'Uploading in the background.',
              }
            : prev
        )

        queueRunPromise = window.electron.runUploadQueue(trip.id, trip.name, trip.date)
      }

      try {
        const existingExports = (await window.electron.listExports(trip.id)) as ExportRecord[]

        for (const asset of batchAssets) {
          if (uploadCancelledRef.current) break

          updateUploadActivityItems([asset.id], {
            stage: 'checking',
            detail: 'Checking for a matching export...',
          })

          const reusableExport = existingExports
            .filter((record) => matchesRequestedExport(record, asset.id, request))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]

          let exportId = reusableExport?.id || null

          if (reusableExport) {
            updateUploadActivityItems([asset.id], {
              exportId,
              stage: 'queueing',
              progress: 100,
              detail: 'Reusing matching export.',
            })
          } else {
            const nextExportId = crypto.randomUUID()
            updateUploadActivityItems([asset.id], {
              exportId: nextExportId,
              stage: 'exporting',
              progress: 0,
              detail: 'Preparing export for upload...',
            })

            const exportResult = await window.electron.runExport(trip.id, {
              exportId: nextExportId,
              sourceType: 'asset',
              sourceId: asset.id,
              presetId: request.presetId,
              advancedSettings: request.advancedSettings,
            })

            if (uploadCancelledRef.current) {
              updateUploadActivityItems([asset.id], {
                stage: 'stopped',
                detail: 'Upload stopped by user.',
              })
              break
            }

            if (!exportResult.success || !exportResult.exportId) {
              updateUploadActivityItems([asset.id], {
                stage: 'failed_export',
                detail: exportResult.error || 'Export failed.',
              })
              continue
            }

            exportId = exportResult.exportId
            updateUploadActivityItems([asset.id], {
              exportId,
              stage: 'queueing',
              progress: 100,
              detail: 'Export ready. Queueing upload...',
            })
          }

          try {
            const uploadTitle = `${trip.date || new Date().toISOString().split('T')[0]} - ${trip.name} - ${buildUploadAssetLabel(asset)}`
            let jobResult = await window.electron.createUploadJob({
              exportId,
              title: uploadTitle,
              description: request.description,
              visibility: request.visibility,
            })

            if (jobResult.queueState === 'already_running') {
              updateUploadActivityItems([asset.id], {
                exportId,
                stage: 'already_running',
                detail: 'Upload already running.',
              })
              continue
            }

            if (jobResult.queueState === 'already_uploaded') {
              const shouldReupload = confirmReupload(buildUploadAssetLabel(asset))
              if (!shouldReupload) {
                updateUploadActivityItems([asset.id], {
                  exportId,
                  stage: 'already_uploaded',
                  progress: 100,
                  detail: 'Already uploaded. Re-upload skipped.',
                })
                continue
              }

              jobResult = await window.electron.createUploadJob({
                exportId,
                title: uploadTitle,
                description: request.description,
                visibility: request.visibility,
                forceReupload: true,
              })

              updateUploadActivityItems([asset.id], {
                exportId,
                stage: 'queueing',
                progress: 100,
                detail: 'Re-upload confirmed. Queueing upload...',
              })
            }

            queuedUploads += 1
            updateUploadActivityItems([asset.id], {
              exportId,
              stage: 'queued',
              progress: 0,
              detail: 'Queued for upload.',
            })
            ensureQueueRunning()
          } catch (error) {
            updateUploadActivityItems([asset.id], {
              stage: 'failed_queue',
              detail: error instanceof Error ? error.message : 'Could not queue upload.',
            })
          }
        }

        if (uploadCancelledRef.current) {
          setUploadActivity((prev) =>
            prev
              ? {
                  ...prev,
                  status: 'Upload batch stopped.',
                  canDismiss: true,
                  items: prev.items.map((item) =>
                    ['pending', 'checking', 'exporting', 'queueing', 'queued', 'uploading'].includes(item.stage)
                      ? { ...item, stage: 'stopped', detail: 'Upload stopped by user.' }
                      : item
                  ),
                }
              : prev
          )
          await refreshAssetsAfterUpload()
          return
        }

        if (queuedUploads === 0) {
          setUploadActivity((prev) =>
            prev
              ? {
                  ...prev,
                  status: 'Nothing new was queued for upload.',
                  canDismiss: true,
                }
              : prev
          )
          await refreshAssetsAfterUpload()
          return
        }

        if (queueRunPromise) {
          await queueRunPromise
        }
        stopUploadPolling()
        await syncUploadActivityFromJobs(trip.id)

        setUploadActivity((prev) => {
          if (!prev) return prev
          const failedCount = prev.items.filter((item) =>
            item.stage === 'failed_export' || item.stage === 'failed_queue' || item.stage === 'failed_upload'
          ).length
          const uploadedCount = prev.items.filter((item) =>
            item.stage === 'uploaded' || item.stage === 'already_uploaded'
          ).length

          return {
            ...prev,
            status:
              failedCount > 0
                ? `Finished with ${uploadedCount} uploaded and ${failedCount} failed.`
                : `Finished with ${uploadedCount} uploaded.`,
            canDismiss: true,
          }
        })
      } catch (error) {
        stopUploadPolling()
        setUploadActivity((prev) =>
          prev
            ? {
                ...prev,
                status: error instanceof Error ? error.message : 'Upload batch failed.',
                items: prev.items.map((item) =>
                  ['queued', 'uploading', 'queueing'].includes(item.stage)
                    ? {
                        ...item,
                        stage: 'failed_upload',
                        detail: error instanceof Error ? error.message : 'Upload failed.',
                      }
                    : item
                ),
                canDismiss: true,
              }
            : prev
        )
      } finally {
        await refreshAssetsAfterUpload()
      }
    })()
  }, [
    refreshAssetsAfterUpload,
    selectedTrip,
    stopUploadPolling,
    syncUploadActivityFromJobs,
    updateUploadActivityItems,
    uploadRequest,
  ])

  const handleStopUploadActivity = useCallback(async () => {
    const currentActivity = uploadActivity
    if (!currentActivity) return

    uploadCancelledRef.current = true
    stopUploadPolling()
    await Promise.all([
      window.electron.cancelActiveExports(),
      window.electron.cancelUploadQueue(currentActivity.tripId),
    ])

    setUploadActivity((prev) =>
      prev
        ? {
            ...prev,
            status: 'Stopping upload batch...',
            items: prev.items.map((item) =>
              ['pending', 'checking', 'exporting', 'queueing', 'queued', 'uploading'].includes(item.stage)
                ? { ...item, stage: 'stopped', detail: 'Upload stopped by user.' }
                : item
            ),
          }
        : prev
    )
  }, [stopUploadPolling, uploadActivity])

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
        onSelectAsset={handleSelectAsset}
        onEditAsset={(asset) => void handleEditAsset(asset)}
        onRequestUpload={(assets) => handleRequestUpload(assets as SelectedAsset[])}
        selectedAssetId={selectedAsset?.id ?? null}
        refreshKey={gridRefreshKey}
        assetMutation={assetMutation}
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
      onExport={handleExportAsset}
      onUpload={
        selectedAsset
          ? () => handleRequestUpload([selectedAsset])
          : undefined
      }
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
      {selectedTrip && uploadRequest && (
        <UploadPreflightDialog
          visible={true}
          assets={uploadRequest}
          onClose={() => setUploadRequest(null)}
          onStart={handleStartUploadBatch}
        />
      )}
      {uploadActivity && (
        <UploadActivityPanel
          title={uploadActivity.title}
          status={uploadActivity.status}
          items={uploadActivity.items}
          collapsed={uploadActivity.collapsed}
          canDismiss={uploadActivity.canDismiss}
          onToggleCollapsed={() =>
            setUploadActivity((prev) => (prev ? { ...prev, collapsed: !prev.collapsed } : prev))
          }
          onStop={() => void handleStopUploadActivity()}
          onDismiss={() => setUploadActivity((prev) => (prev?.canDismiss ? null : prev))}
        />
      )}
      <SettingsPanel visible={showSettings} onClose={() => setShowSettings(false)} />
    </ThemeProvider>
  )
}
