import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './CompilationEditor.css'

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

interface SequenceRecord {
  id: string
  tripId: string
  assetId: string | null
  name: string
}

interface SequenceItem {
  id: string
  sequenceId: string
  clipId: string | null
  assetId: string | null
  orderIndex: number
}

interface FlattenedSegment {
  id: string
  assetId: string
  sourceAssetId: string
  topLevelItemId: string
  label: string
  durationMs: number
  sourceStartMs: number
  sourceEndMs: number
  cumulativeStartMs: number
}

interface CompilationEditorProps {
  asset: Asset
  onBack: () => void
  onCompilationChanged?: (assetId: string) => void | Promise<void>
}

function DragHandleIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M5 3h1.5v1.5H5zm0 4h1.5v1.5H5zm0 4h1.5v1.5H5zm4.5-8H11v1.5H9.5zm0 4H11v1.5H9.5zm0 4H11v1.5H9.5z" fill="currentColor" />
    </svg>
  )
}

function ArrowUpIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 3.5 4.5 7h2.25v5.5h2.5V7h2.25z" fill="currentColor" />
    </svg>
  )
}

function ArrowDownIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 12.5 11.5 9H9.25V3.5h-2.5V9H4.5z" fill="currentColor" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M5 4.5h6l-.4 7.25A1 1 0 0 1 9.6 12.7H6.4a1 1 0 0 1-.99-.95zM6.25 2.5h3.5l.5 1h2v1.5H3.75V3.5h2z" fill="currentColor" />
    </svg>
  )
}

function VolumeOnIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M7.5 3 4.6 5.8H2.4v4.4h2.2L7.5 13zM10.4 5.2a.75.75 0 0 1 1.05.08 4.3 4.3 0 0 1 0 5.44.75.75 0 1 1-1.13-.98 2.8 2.8 0 0 0 0-3.48.75.75 0 0 1 .04-1.06Zm1.9-2.2a.75.75 0 0 1 1.05.11 7.4 7.4 0 0 1 0 9.74.75.75 0 1 1-1.15-.96 5.9 5.9 0 0 0 0-7.82.75.75 0 0 1 .1-1.07Z"
        fill="currentColor"
      />
    </svg>
  )
}

function VolumeOffIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M7.5 3 4.6 5.8H2.4v4.4h2.2L7.5 13z" fill="currentColor" />
      <path
        d="M10.1 5.1a.75.75 0 0 1 1.06 0L13 6.94l1.84-1.84a.75.75 0 1 1 1.06 1.06L14.06 8l1.84 1.84a.75.75 0 0 1-1.06 1.06L13 9.06l-1.84 1.84a.75.75 0 0 1-1.06-1.06L11.94 8 10.1 6.16a.75.75 0 0 1 0-1.06Z"
        fill="currentColor"
      />
    </svg>
  )
}

function formatDuration(ms: number): string {
  if (ms <= 0) return '0:00'
  const totalSec = Math.floor(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${min}:${sec.toString().padStart(2, '0')}`
}

function formatTime(ms: number): string {
  if (ms < 0) ms = 0
  const totalSec = ms / 1000
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${min}:${sec.toFixed(1).padStart(4, '0')}`
}

function getAssetLabel(asset: Asset): string {
  if (asset.name?.trim()) return asset.name.trim()
  const fileName = asset.sourcePath.split('/').pop() || asset.sourcePath.split('\\').pop() || asset.sourcePath
  if (asset.originType === 'clip' && asset.startMs !== null && asset.endMs !== null) {
    return `${fileName} (${formatDuration(asset.startMs)} - ${formatDuration(asset.endMs)})`
  }
  return fileName
}

function buildFlattenedSegments(
  compilationAssetId: string,
  assetById: Map<string, Asset>,
  clipAssetByClipId: Map<string, Asset>,
  sequenceByAssetId: Map<string, SequenceRecord>,
  itemsBySequenceId: Map<string, SequenceItem[]>
): FlattenedSegment[] {
  const segments: FlattenedSegment[] = []

  const walkAsset = (
    assetId: string,
    topLevelItemId: string,
    visitedCompilationAssetIds: Set<string>
  ) => {
    const currentAsset = assetById.get(assetId)
    if (!currentAsset) return

    if (currentAsset.originType === 'compilation') {
      if (visitedCompilationAssetIds.has(assetId)) return

      const nestedSequence = sequenceByAssetId.get(assetId)
      if (!nestedSequence) return

      const nestedVisited = new Set(visitedCompilationAssetIds)
      nestedVisited.add(assetId)

      for (const nestedItem of itemsBySequenceId.get(nestedSequence.id) || []) {
        const nestedAssetId =
          nestedItem.assetId || (nestedItem.clipId ? clipAssetByClipId.get(nestedItem.clipId)?.id : null)
        if (!nestedAssetId) continue
        walkAsset(nestedAssetId, topLevelItemId, nestedVisited)
      }
      return
    }

    const sourceAssetId = currentAsset.sourceAssetId || currentAsset.id
    const sourceStartMs = currentAsset.originType === 'clip' ? currentAsset.startMs || 0 : 0
    const sourceEndMs =
      currentAsset.originType === 'clip'
        ? currentAsset.endMs || currentAsset.durationMs
        : currentAsset.durationMs
    const durationMs = Math.max(0, sourceEndMs - sourceStartMs)

    segments.push({
      id: `${topLevelItemId}:${currentAsset.id}:${segments.length}`,
      assetId: currentAsset.id,
      sourceAssetId,
      topLevelItemId,
      label: getAssetLabel(currentAsset),
      durationMs,
      sourceStartMs,
      sourceEndMs,
      cumulativeStartMs: 0,
    })
  }

  const rootSequence = sequenceByAssetId.get(compilationAssetId)
  if (!rootSequence) return []

  for (const item of itemsBySequenceId.get(rootSequence.id) || []) {
    const itemAssetId = item.assetId || (item.clipId ? clipAssetByClipId.get(item.clipId)?.id : null)
    if (!itemAssetId) continue
    walkAsset(itemAssetId, item.id, new Set([compilationAssetId]))
  }

  let elapsed = 0
  return segments.map((segment) => {
    const current = { ...segment, cumulativeStartMs: elapsed }
    elapsed += segment.durationMs
    return current
  })
}

export function CompilationEditor({
  asset,
  onBack,
  onCompilationChanged,
}: CompilationEditorProps) {
  const [tripAssets, setTripAssets] = useState<Asset[]>([])
  const [sequences, setSequences] = useState<SequenceRecord[]>([])
  const [sequenceItemsById, setSequenceItemsById] = useState<Record<string, SequenceItem[]>>({})
  const [selectedAddAssetId, setSelectedAddAssetId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning' | 'error'; message: string } | null>(null)
  const [currentSegmentIndex, setCurrentSegmentIndex] = useState(0)
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null)
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null)
  const [videoSrc, setVideoSrc] = useState<string | null>(null)
  const [isPreparingPreview, setIsPreparingPreview] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [playheadMs, setPlayheadMs] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [previewVolume, setPreviewVolume] = useState(0.85)
  const videoRef = useRef<HTMLVideoElement>(null)
  const currentSourceAssetIdRef = useRef<string | null>(null)
  const pendingSeekMsRef = useRef<number | null>(null)
  const pendingSegmentOffsetMsRef = useRef(0)
  const pendingAutoPlayRef = useRef(false)
  const externalSeekInFlightRef = useRef(false)

  const loadCompilationData = useCallback(async () => {
    setLoading(true)
    try {
      const [nextAssets, nextSequences] = await Promise.all([
        window.electron.listAssets(asset.tripId) as Promise<Asset[]>,
        window.electron.listSequences(asset.tripId) as Promise<SequenceRecord[]>,
      ])

      setTripAssets(nextAssets)
      setSequences(nextSequences)

      const sequence = nextSequences.find((entry) => entry.assetId === asset.id) || null
      if (!sequence) {
        setSequenceItemsById({})
        setNotice({ tone: 'error', message: 'This compilation could not be loaded.' })
        return
      }

      const nextItems = await Promise.all(
        nextSequences.map(async (entry) => {
          const sequenceItems = (await window.electron.getSequenceItems(entry.id)) as SequenceItem[]
          return [entry.id, sequenceItems] as const
        })
      )

      setSequenceItemsById(Object.fromEntries(nextItems))
    } finally {
      setLoading(false)
    }
  }, [asset.id, asset.tripId])

  useEffect(() => {
    void loadCompilationData()
  }, [loadCompilationData])

  const assetById = useMemo(
    () => new Map(tripAssets.map((entry) => [entry.id, entry])),
    [tripAssets]
  )
  const clipAssetByClipId = useMemo(
    () =>
      new Map(
        tripAssets
          .filter((entry): entry is Asset & { clipId: string } => Boolean(entry.clipId))
          .map((entry) => [entry.clipId, entry])
      ),
    [tripAssets]
  )

  const sequenceByAssetId = useMemo(
    () => new Map(sequences.filter((entry) => entry.assetId).map((entry) => [entry.assetId as string, entry])),
    [sequences]
  )

  const itemsBySequenceId = useMemo(() => new Map(Object.entries(sequenceItemsById)), [sequenceItemsById])

  const flattenedSegments = useMemo(
    () => buildFlattenedSegments(asset.id, assetById, clipAssetByClipId, sequenceByAssetId, itemsBySequenceId),
    [asset.id, assetById, clipAssetByClipId, itemsBySequenceId, sequenceByAssetId]
  )

  const totalDurationMs = flattenedSegments.reduce((sum, segment) => sum + segment.durationMs, 0)
  const currentSequence = sequences.find((entry) => entry.assetId === asset.id) || null
  const directSequenceItems = currentSequence ? itemsBySequenceId.get(currentSequence.id) || [] : []
  const directItems = directSequenceItems.map((item) => ({
    item,
    asset: item.assetId
      ? assetById.get(item.assetId) || null
      : item.clipId
        ? clipAssetByClipId.get(item.clipId) || null
        : null,
    startMs: flattenedSegments.find((segment) => segment.topLevelItemId === item.id)?.cumulativeStartMs ?? 0,
  }))

  const addableAssets = tripAssets.filter((entry) => entry.id !== asset.id)
  const currentSegment = flattenedSegments[currentSegmentIndex] || null

  useEffect(() => {
    if (currentSegmentIndex >= flattenedSegments.length) {
      setCurrentSegmentIndex(Math.max(0, flattenedSegments.length - 1))
    }
  }, [currentSegmentIndex, flattenedSegments.length])

  useEffect(() => {
    if (!videoRef.current) return
    videoRef.current.volume = previewVolume
    videoRef.current.muted = previewVolume === 0
  }, [previewVolume])

  useEffect(() => {
    let cancelled = false

    const seekWithinPreview = async (video: HTMLVideoElement, nextSeekMs: number) => {
      externalSeekInFlightRef.current = true
      video.pause()

      await new Promise<void>((resolve) => {
        const finalize = () => {
          video.removeEventListener('seeked', finalize)
          externalSeekInFlightRef.current = false
          resolve()
        }

        video.addEventListener('seeked', finalize, { once: true })
        video.currentTime = nextSeekMs / 1000

        window.setTimeout(() => {
          if (externalSeekInFlightRef.current) {
            finalize()
          }
        }, 250)
      })

      if (pendingAutoPlayRef.current) {
        try {
          await video.play()
        } catch {
          setIsPlaying(false)
        }
      }
    }

    const preparePreview = async () => {
      if (!currentSegment) {
        setVideoSrc(null)
        setPreviewError(null)
        setPlayheadMs(0)
        return
      }

      const pendingOffset = pendingSegmentOffsetMsRef.current
      const nextSeekMs = currentSegment.sourceStartMs + pendingOffset
      pendingSeekMsRef.current = nextSeekMs
      setPlayheadMs(currentSegment.cumulativeStartMs + pendingOffset)

      const currentVideo = videoRef.current
      if (
        currentVideo &&
        currentSourceAssetIdRef.current === currentSegment.sourceAssetId &&
        currentVideo.readyState >= 1
      ) {
        await seekWithinPreview(currentVideo, nextSeekMs)
        return
      }

      setIsPreparingPreview(true)
      setPreviewError(null)

      try {
        const proxyResult = await window.electron.generateProxy(currentSegment.sourceAssetId)
        if (cancelled) return

        if (!proxyResult.success || !proxyResult.path) {
          setPreviewError(proxyResult.error || 'Failed to prepare preview.')
          setVideoSrc(null)
          return
        }

        currentSourceAssetIdRef.current = currentSegment.sourceAssetId
        setVideoSrc(`media-local://${encodeURI(proxyResult.path)}`)
      } catch (err) {
        if (!cancelled) {
          setPreviewError(err instanceof Error ? err.message : 'Failed to prepare preview.')
          setVideoSrc(null)
        }
      } finally {
        if (!cancelled) {
          setIsPreparingPreview(false)
        }
      }
    }

    void preparePreview()
    return () => {
      cancelled = true
    }
  }, [currentSegment])

  const refreshAfterMutation = useCallback(async () => {
    await loadCompilationData()
    await onCompilationChanged?.(asset.id)
  }, [asset.id, loadCompilationData, onCompilationChanged])

  const jumpToOverallMs = useCallback(
    (nextMs: number, continuePlayback = false) => {
      if (flattenedSegments.length === 0) {
        setPlayheadMs(0)
        return
      }

      const clampedMs = Math.max(0, Math.min(nextMs, totalDurationMs))
      const targetIndex = flattenedSegments.findIndex((segment, index) => {
        const nextBoundary =
          index === flattenedSegments.length - 1
            ? totalDurationMs
            : flattenedSegments[index + 1].cumulativeStartMs
        if (index === flattenedSegments.length - 1) {
          return clampedMs >= segment.cumulativeStartMs && clampedMs <= nextBoundary
        }
        return clampedMs >= segment.cumulativeStartMs && clampedMs < nextBoundary
      })
      const safeIndex = targetIndex === -1 ? flattenedSegments.length - 1 : targetIndex
      const targetSegment = flattenedSegments[safeIndex]
      const withinSegmentMs = Math.max(0, clampedMs - targetSegment.cumulativeStartMs)

      if (
        safeIndex === currentSegmentIndex &&
        videoRef.current &&
        currentSourceAssetIdRef.current === targetSegment.sourceAssetId
      ) {
        pendingAutoPlayRef.current = continuePlayback
        pendingSegmentOffsetMsRef.current = withinSegmentMs
        pendingSeekMsRef.current = targetSegment.sourceStartMs + withinSegmentMs
        videoRef.current.currentTime = pendingSeekMsRef.current / 1000
        setPlayheadMs(clampedMs)
        if (continuePlayback) {
          void videoRef.current.play().catch(() => {
            setIsPlaying(false)
          })
        }
        return
      }

      pendingSeekMsRef.current = targetSegment.sourceStartMs + withinSegmentMs
      pendingSegmentOffsetMsRef.current = withinSegmentMs
      pendingAutoPlayRef.current = continuePlayback
      setCurrentSegmentIndex(safeIndex)
      setPlayheadMs(clampedMs)
    },
    [currentSegmentIndex, flattenedSegments, totalDurationMs]
  )

  const handleTogglePlayback = async () => {
    const video = videoRef.current
    if (!video || !currentSegment) return

    if (video.paused) {
      if (playheadMs >= totalDurationMs - 33) {
        jumpToOverallMs(0, true)
        return
      }
      pendingAutoPlayRef.current = true
      try {
        await video.play()
      } catch {
        setIsPlaying(false)
      }
      return
    }

    pendingAutoPlayRef.current = false
    video.pause()
  }

  const handleAddAsset = async () => {
    if (!currentSequence || !selectedAddAssetId) return

    setSaving(true)
    setNotice(null)
    try {
      await window.electron.addAssetToSequence(currentSequence.id, selectedAddAssetId)
      setSelectedAddAssetId('')
      await refreshAfterMutation()
    } catch (err) {
      setNotice({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Failed to add asset to compilation.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleRemoveItem = async (itemId: string) => {
    setSaving(true)
    setNotice(null)
    try {
      await window.electron.removeSequenceItem(itemId)
      await refreshAfterMutation()
    } finally {
      setSaving(false)
    }
  }

  const handleMoveItem = async (itemId: string, direction: 'up' | 'down') => {
    if (!currentSequence) return
    const items = directSequenceItems
    const currentIndex = items.findIndex((entry) => entry.id === itemId)
    const nextIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1
    if (currentIndex === -1 || nextIndex < 0 || nextIndex >= items.length) return

    const reordered = [...items]
    const [moved] = reordered.splice(currentIndex, 1)
    reordered.splice(nextIndex, 0, moved)

    setSaving(true)
    setNotice(null)
    try {
      await window.electron.reorderSequence(
        currentSequence.id,
        reordered.map((entry) => entry.id)
      )
      await refreshAfterMutation()
    } finally {
      setSaving(false)
    }
  }

  const handleReorderItems = async (nextItemIds: string[]) => {
    if (!currentSequence) return

    setSaving(true)
    setNotice(null)
    try {
      await window.electron.reorderSequence(currentSequence.id, nextItemIds)
      await refreshAfterMutation()
    } finally {
      setSaving(false)
      setDraggedItemId(null)
      setDragOverItemId(null)
    }
  }

  const handleDropOnItem = async (targetItemId: string) => {
    if (!draggedItemId || draggedItemId === targetItemId) {
      setDraggedItemId(null)
      setDragOverItemId(null)
      return
    }

    const reordered = [...directSequenceItems]
    const fromIndex = reordered.findIndex((entry) => entry.id === draggedItemId)
    const toIndex = reordered.findIndex((entry) => entry.id === targetItemId)
    if (fromIndex === -1 || toIndex === -1) {
      setDraggedItemId(null)
      setDragOverItemId(null)
      return
    }

    const [moved] = reordered.splice(fromIndex, 1)
    reordered.splice(toIndex, 0, moved)

    await handleReorderItems(reordered.map((entry) => entry.id))
  }

  const jumpToTopLevelItem = (itemId: string) => {
    const firstSegment = flattenedSegments.find((segment) => segment.topLevelItemId === itemId)
    if (!firstSegment) return
    jumpToOverallMs(firstSegment.cumulativeStartMs, isPlaying)
  }

  return (
    <div className="compilation-editor">
      <div className="compilation-editor-header">
        <button className="compilation-editor-back" onClick={onBack}>
          {'\u2190'} Back
        </button>
        <div className="compilation-editor-title-wrap">
          <h2 className="compilation-editor-title">{asset.name?.trim() || 'Compilation'}</h2>
          <p className="compilation-editor-subtitle">
            Reorder assets, preview the full cut, and add more trip assets when needed.
          </p>
        </div>
      </div>

      {notice && (
        <div className={`compilation-editor-notice compilation-editor-notice--${notice.tone}`}>
          <span>{notice.message}</span>
          <button onClick={() => setNotice(null)}>{'\u2715'}</button>
        </div>
      )}

      <div className="compilation-editor-body">
        <section className="compilation-editor-preview">
          <div className="compilation-preview-surface">
            {currentSegment && videoSrc ? (
              <video
                ref={videoRef}
                src={videoSrc}
                controls={false}
                onLoadedMetadata={async () => {
                  const video = videoRef.current
                  if (!video || !currentSegment) return
                  if (pendingSeekMsRef.current !== null) {
                    video.currentTime = pendingSeekMsRef.current / 1000
                  } else {
                    video.currentTime = currentSegment.sourceStartMs / 1000
                  }
                  if (pendingAutoPlayRef.current) {
                    try {
                      await video.play()
                    } catch {
                      setIsPlaying(false)
                    }
                  }
                }}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={() => {
                  const video = videoRef.current
                  if (!video || !currentSegment || externalSeekInFlightRef.current) return

                  const withinSegmentMs = Math.max(
                    0,
                    Math.min(currentSegment.durationMs, video.currentTime * 1000 - currentSegment.sourceStartMs)
                  )
                  const nextOverallMs = currentSegment.cumulativeStartMs + withinSegmentMs
                  setPlayheadMs(nextOverallMs)

                  if (video.currentTime * 1000 >= currentSegment.sourceEndMs - 33) {
                    if (currentSegmentIndex < flattenedSegments.length - 1) {
                      jumpToOverallMs(
                        flattenedSegments[currentSegmentIndex + 1].cumulativeStartMs,
                        !video.paused
                      )
                    } else {
                      pendingAutoPlayRef.current = false
                      video.pause()
                      setPlayheadMs(totalDurationMs)
                    }
                  }
                }}
                className="compilation-preview-video"
              />
            ) : (
              <div className="compilation-preview-empty">
                {loading
                  ? 'Loading compilation...'
                  : directSequenceItems.length === 0
                    ? 'Add assets to start building this compilation.'
                    : 'Preview unavailable.'}
              </div>
            )}

            {(isPreparingPreview || previewError) && (
              <div className="compilation-preview-overlay">
                <span>{isPreparingPreview ? 'Preparing preview...' : previewError}</span>
              </div>
            )}
          </div>

          <div className="compilation-preview-controls">
            <div className="compilation-preview-controls-main">
              <div className="compilation-preview-transport">
                <button
                  className="compilation-ctrl-btn"
                  aria-label="Back 5 seconds"
                  title="Back 5 seconds"
                  onClick={() => jumpToOverallMs(Math.max(0, playheadMs - 5000), isPlaying)}
                >
                  -5s
                </button>
                <button
                  className="compilation-ctrl-btn compilation-ctrl-btn--accent compilation-preview-play-btn"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  title={isPlaying ? 'Pause' : 'Play'}
                  onClick={() => void handleTogglePlayback()}
                >
                  {isPlaying ? '\u23F8' : '\u25B6'}
                </button>
                <button
                  className="compilation-ctrl-btn"
                  aria-label="Forward 5 seconds"
                  title="Forward 5 seconds"
                  onClick={() => jumpToOverallMs(Math.min(totalDurationMs, playheadMs + 5000), isPlaying)}
                >
                  +5s
                </button>
              </div>
              <div className="compilation-preview-progress">
                <input
                  className="compilation-preview-slider"
                  type="range"
                  min={0}
                  max={Math.max(totalDurationMs, 1)}
                  step={100}
                  value={Math.min(playheadMs, totalDurationMs)}
                  onChange={(event) => jumpToOverallMs(Number(event.target.value), isPlaying)}
                />
                <span className="compilation-preview-time">
                  {formatTime(playheadMs)} / {formatTime(totalDurationMs)}
                </span>
              </div>
            </div>
            <div className="compilation-preview-volume">
              <button
                className="compilation-preview-volume-btn"
                type="button"
                onClick={() => setPreviewVolume((value) => (value === 0 ? 0.85 : 0))}
                title={previewVolume === 0 ? 'Unmute preview' : 'Mute preview'}
                aria-label={previewVolume === 0 ? 'Unmute preview' : 'Mute preview'}
              >
                {previewVolume === 0 ? <VolumeOffIcon /> : <VolumeOnIcon />}
              </button>
              <input
                className="compilation-preview-volume-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={previewVolume}
                onChange={(event) => setPreviewVolume(Number(event.target.value))}
              />
            </div>
          </div>

        </section>

        <aside className="compilation-editor-sidebar">
          <section className="compilation-sidebar-section">
            <h3 className="compilation-sidebar-title">Add Assets</h3>
            <div className="compilation-add-row">
              <select
                className="compilation-add-select"
                value={selectedAddAssetId}
                onChange={(event) => setSelectedAddAssetId(event.target.value)}
              >
                <option value="">Choose an asset from this trip</option>
                {addableAssets.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {getAssetLabel(entry)}
                  </option>
                ))}
              </select>
              <button
                className="compilation-ctrl-btn compilation-ctrl-btn--accent"
                onClick={() => void handleAddAsset()}
                disabled={!selectedAddAssetId || saving}
              >
                Add
              </button>
            </div>
          </section>

          <section className="compilation-sidebar-section">
            <div className="compilation-sidebar-heading">
              <h3 className="compilation-sidebar-title">Compilation Items</h3>
              <span>{directSequenceItems.length} asset{directSequenceItems.length === 1 ? '' : 's'}</span>
            </div>

            <div className="compilation-item-list">
              {directItems.length === 0 ? (
                <div className="compilation-item-empty">No assets yet. Add assets from this trip to start the compilation.</div>
              ) : (
                directItems.map(({ item, asset: itemAsset, startMs }, index) => (
                  <div
                    key={item.id}
                    className={`compilation-item-card ${draggedItemId === item.id ? 'compilation-item-card--dragging' : ''} ${dragOverItemId === item.id ? 'compilation-item-card--drag-over' : ''}`}
                    onClick={() => jumpToTopLevelItem(item.id)}
                    onDragOver={(event) => {
                      event.preventDefault()
                      if (draggedItemId && draggedItemId !== item.id) {
                        setDragOverItemId(item.id)
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverItemId === item.id) {
                        setDragOverItemId(null)
                      }
                    }}
                    onDrop={(event) => {
                      event.preventDefault()
                      void handleDropOnItem(item.id)
                    }}
                  >
                    <div className="compilation-item-card-row">
                      <button
                        className="compilation-item-drag"
                        draggable={!saving}
                        onClick={(event) => event.stopPropagation()}
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = 'move'
                          setDraggedItemId(item.id)
                        }}
                        onDragEnd={() => {
                          setDraggedItemId(null)
                          setDragOverItemId(null)
                        }}
                        title="Drag to reorder"
                        aria-label="Drag to reorder"
                      >
                        <DragHandleIcon />
                      </button>
                      <div className="compilation-item-copy">
                        <span className="compilation-item-name">
                          {itemAsset ? getAssetLabel(itemAsset) : 'Missing asset'}
                        </span>
                        <span className="compilation-item-meta">
                          #{index + 1} · {formatTime(startMs)}
                        </span>
                      </div>
                      <div className="compilation-item-card-actions" onClick={(event) => event.stopPropagation()}>
                        <button
                          onClick={() => void handleMoveItem(item.id, 'up')}
                          disabled={saving || index === 0}
                          title="Move up"
                          aria-label="Move up"
                        >
                          <ArrowUpIcon />
                        </button>
                        <button
                          onClick={() => void handleMoveItem(item.id, 'down')}
                          disabled={saving || index === directItems.length - 1}
                          title="Move down"
                          aria-label="Move down"
                        >
                          <ArrowDownIcon />
                        </button>
                        <button
                          onClick={() => void handleRemoveItem(item.id)}
                          disabled={saving}
                          title="Remove"
                          aria-label="Remove"
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
