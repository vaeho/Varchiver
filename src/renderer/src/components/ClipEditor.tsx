// Clip editor component for trim, split, and clip extraction
// E3-S3.1: Non-destructive core edits

import { useState, useEffect, useCallback, useRef } from 'react'
import './ClipEditor.css'

interface Asset {
  id: string
  tripId: string
  sourcePath: string
  managedPath: string | null
  storageMode: string
  durationMs: number
  width: number
  height: number
  fps: number
  codec: string
  status: string
  proxyPath: string | null
  proxyStatus: string
}

interface Clip {
  id: string
  assetId: string
  startMs: number
  endMs: number
  audioMode: string
  cropRegion: string | null
  zoomPreset: string | null
  createdAt: string
}

interface ClipEditorProps {
  asset: Asset
  onBack: () => void
  onClipsChanged?: () => void
}

function VolumeOnIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 9h4l5-4v14l-5-4H5z" fill="currentColor" />
      <path
        d="M17 9.2a4.2 4.2 0 0 1 0 5.6M18.8 7a7.4 7.4 0 0 1 0 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

function VolumeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 9h4l5-4v14l-5-4H5z" fill="currentColor" />
      <path
        d="M17 9l4 6M21 9l-4 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

function formatTime(ms: number): string {
  if (ms < 0) ms = 0
  const totalSec = ms / 1000
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${min}:${sec.toFixed(1).padStart(4, '0')}`
}

function parseTime(str: string): number | null {
  const parts = str.split(':')
  if (parts.length !== 2) return null
  const min = parseInt(parts[0], 10)
  const sec = parseFloat(parts[1])
  if (isNaN(min) || isNaN(sec)) return null
  return (min * 60 + sec) * 1000
}

type FramingPreset = 'source' | '16:9' | '9:16' | '1:1'
type FramingHandle = 'nw' | 'ne' | 'sw' | 'se'

function computeCenteredCrop(
  sourceWidth: number,
  sourceHeight: number,
  targetAspect: number
): { x: number; y: number; width: number; height: number } {
  const sourceAspect = sourceWidth / sourceHeight

  if (sourceAspect > targetAspect) {
    const width = Math.round(sourceHeight * targetAspect)
    return {
      x: Math.round((sourceWidth - width) / 2),
      y: 0,
      width,
      height: sourceHeight,
    }
  }

  const height = Math.round(sourceWidth / targetAspect)
  return {
    x: 0,
    y: Math.round((sourceHeight - height) / 2),
    width: sourceWidth,
    height,
  }
}

function getAspectRatioForPreset(preset: FramingPreset, sourceWidth: number, sourceHeight: number): number {
  if (preset === 'source') return sourceWidth / sourceHeight
  if (preset === '16:9') return 16 / 9
  if (preset === '9:16') return 9 / 16
  return 1
}

function getMaxFrameForPreset(
  preset: FramingPreset,
  sourceWidth: number,
  sourceHeight: number
): { x: number; y: number; width: number; height: number } {
  if (preset === 'source') {
    return { x: 0, y: 0, width: sourceWidth, height: sourceHeight }
  }

  return computeCenteredCrop(sourceWidth, sourceHeight, getAspectRatioForPreset(preset, sourceWidth, sourceHeight))
}

function detectFramingPreset(cropWidth: number, cropHeight: number, sourceWidth: number, sourceHeight: number): FramingPreset {
  const cropAspect = cropWidth / cropHeight
  const candidates: FramingPreset[] = ['source', '16:9', '9:16', '1:1']

  let bestPreset: FramingPreset = 'source'
  let bestDistance = Number.POSITIVE_INFINITY

  for (const preset of candidates) {
    const distance = Math.abs(cropAspect - getAspectRatioForPreset(preset, sourceWidth, sourceHeight))
    if (distance < bestDistance) {
      bestDistance = distance
      bestPreset = preset
    }
  }

  return bestPreset
}

function isFullFrame(x: number, y: number, width: number, height: number, sourceWidth: number, sourceHeight: number): boolean {
  return x <= 0 && y <= 0 && width >= sourceWidth && height >= sourceHeight
}

function deriveZoomLevel(
  preset: FramingPreset,
  cropWidth: number,
  cropHeight: number,
  sourceWidth: number,
  sourceHeight: number
): number {
  const baseFrame = getMaxFrameForPreset(preset, sourceWidth, sourceHeight)
  return Math.max(
    1,
    Math.min(2, Math.min(baseFrame.width / Math.max(1, cropWidth), baseFrame.height / Math.max(1, cropHeight)))
  )
}

function Timeline({
  durationMs,
  startMs,
  endMs,
  playheadMs,
  onChangeStart,
  onChangeEnd,
  onSeek,
}: {
  durationMs: number
  startMs: number
  endMs: number
  playheadMs: number
  onChangeStart: (ms: number) => void
  onChangeEnd: (ms: number) => void
  onSeek: (ms: number) => void
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const dragging = useRef<'start' | 'end' | null>(null)

  const msToPercent = (ms: number) => (durationMs > 0 ? (ms / durationMs) * 100 : 0)

  const handleMouseDown = (which: 'start' | 'end') => (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragging.current = which

    const onMove = (me: MouseEvent) => {
      if (!trackRef.current || !dragging.current) return
      const rect = trackRef.current.getBoundingClientRect()
      const pct = Math.max(0, Math.min(1, (me.clientX - rect.left) / rect.width))
      const ms = pct * durationMs
      if (dragging.current === 'start') {
        const clamped = Math.min(ms, endMs - 100)
        onChangeStart(clamped)
        onSeek(clamped)
      } else {
        const clamped = Math.max(ms, startMs + 100)
        onChangeEnd(clamped)
        onSeek(clamped)
      }
    }

    const onUp = () => {
      dragging.current = null
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }

    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  const handleTrackClick = (e: React.MouseEvent) => {
    if (!trackRef.current) return
    const rect = trackRef.current.getBoundingClientRect()
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    onSeek(pct * durationMs)
  }

  return (
    <div className="clip-timeline-container">
      <div className="clip-timeline" ref={trackRef} onClick={handleTrackClick}>
        <div
          className="clip-timeline-fill"
          style={{
            left: `${msToPercent(startMs)}%`,
            width: `${msToPercent(endMs - startMs)}%`,
          }}
        />
        <div
          className="clip-timeline-playhead"
          style={{ left: `${msToPercent(playheadMs)}%` }}
        />
        <div
          className="clip-timeline-handle clip-timeline-handle--start"
          style={{ left: `${msToPercent(startMs)}%` }}
          onMouseDown={handleMouseDown('start')}
        />
        <div
          className="clip-timeline-handle clip-timeline-handle--end"
          style={{ left: `calc(${msToPercent(endMs)}% - 8px)` }}
          onMouseDown={handleMouseDown('end')}
        />
      </div>
      <div className="clip-timeline-time">
        <span>{formatTime(0)}</span>
        <span>{formatTime(durationMs)}</span>
      </div>
    </div>
  )
}

export function ClipEditor({ asset, onBack, onClipsChanged }: ClipEditorProps) {
  const [clips, setClips] = useState<Clip[]>([])
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null)
  const [trimStart, setTrimStart] = useState(0)
  const [trimEnd, setTrimEnd] = useState(asset.durationMs)
  const [playheadMs, setPlayheadMs] = useState(0)
  const [audioMode, setAudioMode] = useState<'inherit' | 'mute'>('inherit')
  const [cropEnabled, setCropEnabled] = useState(false)
  const [framingPreset, setFramingPreset] = useState<FramingPreset>('source')
  const [zoomLevel, setZoomLevel] = useState(1)
  const [cropX, setCropX] = useState(0)
  const [cropY, setCropY] = useState(0)
  const [cropW, setCropW] = useState(0)
  const [cropH, setCropH] = useState(0)
  const [videoSrc, setVideoSrc] = useState<string | null>(null)
  const [proxyGenerating, setProxyGenerating] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [previewVolume, setPreviewVolume] = useState(0.85)
  const [previewFrameRect, setPreviewFrameRect] = useState({ left: 0, top: 0, width: 0, height: 0 })
  const [isFramingMode, setIsFramingMode] = useState(false)
  const [zoomInputValue, setZoomInputValue] = useState('100')
  const [isZoomInputFocused, setIsZoomInputFocused] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const previewSurfaceRef = useRef<HTMLDivElement>(null)
  const autoRecoveryTried = useRef(false)
  const pendingSeekMsRef = useRef<number | null>(null)
  const previewStopAtMsRef = useRef<number | null>(null)
  const framingDragRef = useRef<{ startClientX: number; startClientY: number; startCropX: number; startCropY: number } | null>(null)
  const cropStateRef = useRef({ x: 0, y: 0, width: asset.width, height: asset.height })

  const applyCropRegion = useCallback((
    nextX: number,
    nextY: number,
    nextWidth: number,
    nextHeight: number,
    nextPreset = framingPreset
  ) => {
    const boundedX = Math.max(0, Math.min(asset.width - nextWidth, Math.round(nextX)))
    const boundedY = Math.max(0, Math.min(asset.height - nextHeight, Math.round(nextY)))
    const boundedWidth = Math.max(1, Math.min(asset.width, Math.round(nextWidth)))
    const boundedHeight = Math.max(1, Math.min(asset.height, Math.round(nextHeight)))
    const nextCropEnabled = !isFullFrame(boundedX, boundedY, boundedWidth, boundedHeight, asset.width, asset.height)

    setCropEnabled(nextCropEnabled)
    setCropX(boundedX)
    setCropY(boundedY)
    setCropW(boundedWidth)
    setCropH(boundedHeight)
    setFramingPreset(nextPreset)
    setZoomLevel(deriveZoomLevel(nextPreset, boundedWidth, boundedHeight, asset.width, asset.height))
  }, [asset.height, asset.width, framingPreset])

  const loadClips = useCallback(async () => {
    const result = (await window.electron.listClips(asset.id)) as Clip[]
    setClips(result)
  }, [asset.id])

  useEffect(() => {
    loadClips()
  }, [loadClips])

  // Resolve video source (proxy-first, never load raw 4K directly)
  useEffect(() => {
    let cancelled = false

    const resolveSource = async () => {
      if (asset.status === 'missing') {
        setVideoSrc(null)
        setProxyGenerating(false)
        setPreviewError('Source file missing')
        return
      }

      // Always go through generateProxy - it checks if file exists on disk,
      // regenerates if deleted, and deduplicates concurrent requests.
      setProxyGenerating(true)
      setPreviewError(null)
      setVideoSrc(null)
      try {
        const res = await window.electron.generateProxy(asset.id)
        if (cancelled) return
        if (res.success && res.path) {
          setVideoSrc(`media-local://${encodeURI(res.path)}`)
        } else {
          setPreviewError(res.error || 'Failed to generate preview proxy')
        }
      } catch (err) {
        if (!cancelled) {
          setPreviewError(err instanceof Error ? err.message : 'Failed to generate preview proxy')
        }
      }
      if (!cancelled) setProxyGenerating(false)
    }
    resolveSource()

    return () => { cancelled = true }
  }, [asset.id, asset.status])

  // Reset trim bounds when asset changes
  useEffect(() => {
    setTrimStart(0)
    setTrimEnd(asset.durationMs)
    setPlayheadMs(0)
    setSelectedClipId(null)
    setAudioMode('inherit')
    setCropEnabled(false)
    setFramingPreset('source')
    setZoomLevel(1)
    setCropX(0)
    setCropY(0)
    setCropW(asset.width)
    setCropH(asset.height)
    setIsPlaying(false)
    setIsFramingMode(false)
    setZoomInputValue('100')
    setIsZoomInputFocused(false)
    autoRecoveryTried.current = false
  }, [asset.id, asset.durationMs, asset.width, asset.height])

  useEffect(() => {
    if (!isZoomInputFocused) {
      setZoomInputValue(String(Math.round(zoomLevel * 100)))
    }
  }, [isZoomInputFocused, zoomLevel])

  const seekToMs = useCallback((ms: number) => {
    const clamped = Math.max(0, Math.min(ms, asset.durationMs))
    setPlayheadMs((prev) => (Math.abs(prev - clamped) < 1 ? prev : clamped))

    const video = videoRef.current
    if (!video) {
      pendingSeekMsRef.current = clamped
      return
    }

    if (video.readyState >= 1 && Number.isFinite(video.duration) && video.duration > 0) {
      const boundedForVideo = Math.max(0, Math.min(clamped, video.duration * 1000))
      video.currentTime = boundedForVideo / 1000
      pendingSeekMsRef.current = null
      return
    }

    pendingSeekMsRef.current = clamped
  }, [asset.durationMs])

  const applyFraming = useCallback((preset: FramingPreset, nextZoomLevel: number, centerX?: number, centerY?: number) => {
    const boundedZoom = Math.max(1, Math.min(2, nextZoomLevel))
    const baseFrame = getMaxFrameForPreset(preset, asset.width, asset.height)
    const width = Math.max(1, Math.round(baseFrame.width / boundedZoom))
    const height = Math.max(1, Math.round(baseFrame.height / boundedZoom))
    const currentCenterX = cropStateRef.current.width > 0 ? cropStateRef.current.x + cropStateRef.current.width / 2 : asset.width / 2
    const currentCenterY = cropStateRef.current.height > 0 ? cropStateRef.current.y + cropStateRef.current.height / 2 : asset.height / 2
    const targetCenterX = centerX ?? currentCenterX
    const targetCenterY = centerY ?? currentCenterY
    const nextX = Math.round(Math.max(0, Math.min(asset.width - width, targetCenterX - width / 2)))
    const nextY = Math.round(Math.max(0, Math.min(asset.height - height, targetCenterY - height / 2)))
    const nextCropEnabled = preset !== 'source' || boundedZoom > 1.01

    if (nextCropEnabled) {
      applyCropRegion(nextX, nextY, width, height, preset)
      return
    }

    setFramingPreset(preset)
    setZoomLevel(1)
    setCropEnabled(false)
    setCropX(0)
    setCropY(0)
    setCropW(asset.width)
    setCropH(asset.height)
  }, [applyCropRegion, asset.height, asset.width])

  // When selecting a clip, load its trim range and edit params
  useEffect(() => {
    if (selectedClipId) {
      const clip = clips.find((c) => c.id === selectedClipId)
      if (clip) {
        setTrimStart(clip.startMs)
        setTrimEnd(clip.endMs)
        seekToMs(clip.startMs)
        setAudioMode(clip.audioMode === 'mute' ? 'mute' : 'inherit')
        if (clip.cropRegion) {
          try {
            const crop = JSON.parse(clip.cropRegion)
            setCropEnabled(true)
            const nextCropX = crop.x ?? 0
            const nextCropY = crop.y ?? 0
            const nextCropW = crop.width ?? asset.width
            const nextCropH = crop.height ?? asset.height
            const preset = detectFramingPreset(nextCropW, nextCropH, asset.width, asset.height)
            const baseFrame = getMaxFrameForPreset(preset, asset.width, asset.height)
            const detectedZoom = Math.max(
              1,
              Math.min(2, Math.min(baseFrame.width / nextCropW, baseFrame.height / nextCropH))
            )

            setCropX(nextCropX)
            setCropY(nextCropY)
            setCropW(nextCropW)
            setCropH(nextCropH)
            setFramingPreset(preset)
            setZoomLevel(detectedZoom)
            setIsFramingMode(true)
          } catch {
            setCropEnabled(false)
            setFramingPreset('source')
            setZoomLevel(1)
            setIsFramingMode(false)
          }
        } else {
          const detectedZoom = clip.zoomPreset === '2x' ? 2 : clip.zoomPreset === '1.5x' ? 1.5 : 1
          applyFraming('source', detectedZoom, asset.width / 2, asset.height / 2)
          setIsFramingMode(detectedZoom > 1.01)
        }
      }
    } else {
      setIsFramingMode(false)
    }
  }, [selectedClipId, clips, asset.width, asset.height, applyFraming, seekToMs])

  useEffect(() => {
    if (playheadMs < trimStart) {
      seekToMs(trimStart)
      return
    }
    if (playheadMs > trimEnd) {
      seekToMs(trimEnd)
    }
  }, [trimStart, trimEnd, seekToMs]) // only re-evaluate when trim bounds change

  useEffect(() => {
    cropStateRef.current = { x: cropX, y: cropY, width: cropW, height: cropH }
  }, [cropH, cropW, cropX, cropY])

  const buildClipParams = () => {
    const params: Record<string, unknown> = {
      assetId: asset.id,
      startMs: trimStart,
      endMs: trimEnd,
      audioMode,
      zoomPreset: null,
      cropRegion: cropEnabled
        ? JSON.stringify({ x: cropX, y: cropY, width: cropW, height: cropH })
        : null,
    }
    return params
  }

  useEffect(() => {
    if (!videoRef.current) return
    videoRef.current.volume = previewVolume
    videoRef.current.muted = previewVolume === 0
  }, [previewVolume])

  useEffect(() => {
    const updatePreviewFrame = () => {
      if (!previewSurfaceRef.current || !videoRef.current) return
      const surfaceRect = previewSurfaceRef.current.getBoundingClientRect()
      const videoRect = videoRef.current.getBoundingClientRect()
      setPreviewFrameRect({
        left: videoRect.left - surfaceRect.left,
        top: videoRect.top - surfaceRect.top,
        width: videoRect.width,
        height: videoRect.height,
      })
    }

    updatePreviewFrame()

    const observer = new ResizeObserver(() => updatePreviewFrame())
    if (previewSurfaceRef.current) observer.observe(previewSurfaceRef.current)
    if (videoRef.current) observer.observe(videoRef.current)
    window.addEventListener('resize', updatePreviewFrame)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', updatePreviewFrame)
    }
  }, [videoSrc])

  const handleFramingDragStart = (e: React.MouseEvent) => {
    if (!isFramingMode) return
    if (previewFrameRect.width <= 0 || previewFrameRect.height <= 0) return
    e.preventDefault()
    e.stopPropagation()
    framingDragRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCropX: cropX,
      startCropY: cropY,
    }

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!framingDragRef.current) return
      const deltaX = moveEvent.clientX - framingDragRef.current.startClientX
      const deltaY = moveEvent.clientY - framingDragRef.current.startClientY
      const sourceDeltaX = (deltaX / previewFrameRect.width) * asset.width
      const sourceDeltaY = (deltaY / previewFrameRect.height) * asset.height
      const nextX = Math.round(Math.max(0, Math.min(asset.width - cropW, framingDragRef.current.startCropX + sourceDeltaX)))
      const nextY = Math.round(Math.max(0, Math.min(asset.height - cropH, framingDragRef.current.startCropY + sourceDeltaY)))
      applyCropRegion(nextX, nextY, cropW, cropH)
    }

    const handleMouseUp = () => {
      framingDragRef.current = null
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  const handleFramingResizeStart = (handle: FramingHandle) => (e: React.MouseEvent) => {
    if (!isFramingMode) return
    if (previewFrameRect.width <= 0 || previewFrameRect.height <= 0) return
    e.preventDefault()
    e.stopPropagation()

    const startCrop = cropStateRef.current
    const aspect = framingPreset === 'source'
      ? null
      : getAspectRatioForPreset(framingPreset, asset.width, asset.height)

    const minSourceSize = Math.max(48, Math.round(Math.min(asset.width, asset.height) * 0.04))
    const startWidth = startCrop.width
    const startHeight = startCrop.height
    const startX = startCrop.x
    const startY = startCrop.y

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = ((moveEvent.clientX - e.clientX) / previewFrameRect.width) * asset.width
      const deltaY = ((moveEvent.clientY - e.clientY) / previewFrameRect.height) * asset.height

      let nextWidth = startWidth + (handle.includes('w') ? -deltaX : deltaX)
      let nextHeight = startHeight + (handle.includes('n') ? -deltaY : deltaY)

      if (aspect) {
        const widthFromX = startWidth + (handle.includes('w') ? -deltaX : deltaX)
        const heightFromY = startHeight + (handle.includes('n') ? -deltaY : deltaY)
        const candidateWidth = Math.max(minSourceSize, widthFromX)
        const candidateHeight = Math.max(minSourceSize, heightFromY)
        const widthDrivenHeight = candidateWidth / aspect
        const heightDrivenWidth = candidateHeight * aspect

        if (Math.abs(deltaX) >= Math.abs(deltaY)) {
          nextWidth = candidateWidth
          nextHeight = widthDrivenHeight
        } else {
          nextWidth = heightDrivenWidth
          nextHeight = candidateHeight
        }
      }

      nextWidth = Math.max(minSourceSize, Math.min(asset.width, nextWidth))
      nextHeight = Math.max(minSourceSize, Math.min(asset.height, nextHeight))

      const nextX = handle.includes('w') ? startX + (startWidth - nextWidth) : startX
      const nextY = handle.includes('n') ? startY + (startHeight - nextHeight) : startY

      applyCropRegion(nextX, nextY, nextWidth, nextHeight)
    }

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  const resetEditorSelection = () => {
    setSelectedClipId(null)
    setTrimStart(0)
    setTrimEnd(asset.durationMs)
    setAudioMode('inherit')
    applyFraming('source', 1, asset.width / 2, asset.height / 2)
    setIsFramingMode(false)
    previewStopAtMsRef.current = null
  }

  const commitZoomInput = (value: string) => {
    const normalized = value.replace('%', '').trim()
    if (!normalized) {
      setZoomInputValue(String(Math.round(zoomLevel * 100)))
      return
    }
    const parsed = Number(normalized)
    if (!Number.isFinite(parsed)) {
      setZoomInputValue(String(Math.round(zoomLevel * 100)))
      return
    }
    const bounded = Math.max(100, Math.min(200, Math.round(parsed)))
    setZoomInputValue(String(bounded))
    setIsFramingMode(true)
    applyFraming(framingPreset, bounded / 100)
  }

  const handleZoomInputChange = (value: string) => {
    const normalized = value.replace(/[^0-9]/g, '')
    if (!normalized) {
      setZoomInputValue('')
      return
    }
    setZoomInputValue(normalized)
  }

  const handleCreateClip = async () => {
    await window.electron.createClip(buildClipParams() as never)
    loadClips()
    onClipsChanged?.()
  }

  const handleSplit = async () => {
    if (!selectedClipId) return
    const selectedClip = clips.find((clip) => clip.id === selectedClipId)
    if (!selectedClip) return

    const cutPoint = playheadMs
    if (cutPoint <= selectedClip.startMs + 100 || cutPoint >= selectedClip.endMs - 100) return

    const baseParams = {
      assetId: selectedClip.assetId,
      audioMode,
      cropRegion: cropEnabled
        ? JSON.stringify({ x: cropX, y: cropY, width: cropW, height: cropH })
        : null,
      zoomPreset: null,
    }

    await window.electron.createClip({
      ...baseParams,
      startMs: selectedClip.startMs,
      endMs: cutPoint,
    } as never)
    await window.electron.createClip({
      ...baseParams,
      startMs: cutPoint,
      endMs: selectedClip.endMs,
    } as never)
    await window.electron.deleteClip(selectedClip.id)

    setTrimStart(cutPoint)
    setTrimEnd(selectedClip.endMs)
    seekToMs(cutPoint)
    setSelectedClipId(null)
    loadClips()
    onClipsChanged?.()
  }

  const handlePreviewSelection = async () => {
    if (!selectedClipId || !videoRef.current) return
    const selectedClip = clips.find((clip) => clip.id === selectedClipId)
    if (!selectedClip) return

    previewStopAtMsRef.current = selectedClip.endMs
    seekToMs(selectedClip.startMs)
    try {
      await videoRef.current.play()
    } catch {
      previewStopAtMsRef.current = null
    }
  }

  const handleTogglePlayback = async () => {
    const video = videoRef.current
    if (!video) return

    if (video.paused) {
      if (playheadMs >= trimEnd - 33) {
        seekToMs(trimStart)
      }
      try {
        await video.play()
      } catch {
        setIsPlaying(false)
      }
      return
    }

    video.pause()
  }

  const handleDeleteClip = async (clipId: string) => {
    await window.electron.deleteClip(clipId)
    if (selectedClipId === clipId) {
      resetEditorSelection()
    }
    loadClips()
    onClipsChanged?.()
  }

  const handleUpdateClip = async () => {
    if (!selectedClipId) return
    await window.electron.updateClip(selectedClipId, {
      startMs: trimStart,
      endMs: trimEnd,
      audioMode,
      zoomPreset: null,
      cropRegion: cropEnabled
        ? JSON.stringify({ x: cropX, y: cropY, width: cropW, height: cropH })
        : null,
    })
    loadClips()
    onClipsChanged?.()
  }

  const selectedClip = selectedClipId ? clips.find((clip) => clip.id === selectedClipId) : null
  const canSplit = selectedClip
    ? playheadMs > selectedClip.startMs + 100 && playheadMs < selectedClip.endMs - 100
    : false
  const framingLabel = framingPreset === 'source' ? 'Free' : framingPreset
  const currentSelectionDuration = trimEnd - trimStart
  const previewCropRect = previewFrameRect.width > 0 && previewFrameRect.height > 0
    ? {
        left: previewFrameRect.left + (cropX / asset.width) * previewFrameRect.width,
        top: previewFrameRect.top + (cropY / asset.height) * previewFrameRect.height,
        width: (cropW / asset.width) * previewFrameRect.width,
        height: (cropH / asset.height) * previewFrameRect.height,
      }
    : null

  const fileName = asset.sourcePath.split('/').pop() || asset.sourcePath.split('\\').pop() || ''

  const recoverPreviewOnce = async () => {
    if (autoRecoveryTried.current || asset.status === 'missing') return
    autoRecoveryTried.current = true
    setPreviewError('Preview playback failed. Regenerating proxy...')
    setVideoSrc(null)
    setProxyGenerating(true)

    try {
      const res = await window.electron.generateProxy(asset.id)
      if (res.success && res.path) {
        setVideoSrc(`media-local://${encodeURI(res.path)}`)
        setPreviewError(null)
      } else {
        setPreviewError(res.error || 'Preview playback failed')
      }
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Preview playback failed')
    } finally {
      setProxyGenerating(false)
    }
  }

  return (
    <div className="clip-editor">
      <div className="clip-editor-header">
        <button className="clip-editor-back" onClick={onBack} aria-label="Back to library">
          {'\u2190'} Back
        </button>
        <span className="clip-editor-title" title={fileName}>{fileName}</span>
      </div>

      <div className="clip-editor-preview" ref={previewSurfaceRef}>
        {videoSrc ? (
          <>
            <video
              ref={videoRef}
              src={videoSrc}
              preload="auto"
              onTimeUpdate={() => {
                if (videoRef.current) {
                  const currentMs = videoRef.current.currentTime * 1000
                  setPlayheadMs(currentMs)
                  if (previewStopAtMsRef.current !== null && currentMs >= previewStopAtMsRef.current - 33) {
                    videoRef.current.pause()
                    seekToMs(previewStopAtMsRef.current)
                    previewStopAtMsRef.current = null
                  }
                }
              }}
              onSeeked={() => {
                if (videoRef.current) {
                  setPlayheadMs(videoRef.current.currentTime * 1000)
                }
              }}
              onLoadedMetadata={() => {
                if (pendingSeekMsRef.current !== null) {
                  seekToMs(pendingSeekMsRef.current)
                }
              }}
              onLoadedData={() => {
                autoRecoveryTried.current = false
              }}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onError={() => {
                setIsPlaying(false)
                void recoverPreviewOnce()
              }}
              onEnded={() => {
                setIsPlaying(false)
                if (!videoRef.current) return
                const endedEarly = asset.durationMs > 3000 && videoRef.current.currentTime * 1000 < asset.durationMs - 1500
                if (endedEarly) {
                  void recoverPreviewOnce()
                }
              }}
            />
            {isFramingMode && previewCropRect && (
              <div
                className="clip-preview-frame"
                style={{
                  left: `${previewCropRect.left}px`,
                  top: `${previewCropRect.top}px`,
                  width: `${previewCropRect.width}px`,
                  height: `${previewCropRect.height}px`,
                }}
                onMouseDown={handleFramingDragStart}
              >
                <span className="clip-preview-frame-label">{framingLabel} · {zoomLevel.toFixed(2)}x</span>
                <span className="clip-preview-frame-handle clip-preview-frame-handle--nw" onMouseDown={handleFramingResizeStart('nw')} />
                <span className="clip-preview-frame-handle clip-preview-frame-handle--ne" onMouseDown={handleFramingResizeStart('ne')} />
                <span className="clip-preview-frame-handle clip-preview-frame-handle--sw" onMouseDown={handleFramingResizeStart('sw')} />
                <span className="clip-preview-frame-handle clip-preview-frame-handle--se" onMouseDown={handleFramingResizeStart('se')} />
              </div>
            )}
          </>
        ) : (
          <div className="clip-editor-no-preview">
            {asset.status === 'missing' ? (
              <>
                <span style={{ fontSize: 32 }}>{'\u26A0'}</span>
                <span>Source file missing</span>
              </>
            ) : proxyGenerating ? (
              <>
                <span style={{ fontSize: 32 }}>{'\u23F3'}</span>
                <span>Generating preview...</span>
                <span style={{ fontSize: 11, opacity: 0.5 }}>This may take a minute for large files</span>
              </>
            ) : previewError ? (
              <>
                <span style={{ fontSize: 32 }}>{'\u26A0'}</span>
                <span>{previewError}</span>
                <button
                  className="clip-preview-retry"
                  onClick={() => {
                    autoRecoveryTried.current = false
                    setPreviewError(null)
                    setVideoSrc(null)
                    setProxyGenerating(true)
                    void window.electron.generateProxy(asset.id)
                      .then((res: { success: boolean; path?: string; error?: string }) => {
                        if (res.success && res.path) {
                          setVideoSrc(`media-local://${encodeURI(res.path)}`)
                        } else {
                          setPreviewError(res.error || 'Failed to generate preview proxy')
                        }
                      })
                      .catch((err: unknown) => {
                        setPreviewError(err instanceof Error ? err.message : 'Failed to generate preview proxy')
                      })
                      .finally(() => {
                        setProxyGenerating(false)
                      })
                  }}
                >
                  Retry Preview
                </button>
              </>
            ) : (
              <>
                <span style={{ fontSize: 32 }}>{'\u26A0'}</span>
                <span>Loading preview...</span>
              </>
            )}
          </div>
        )}
      </div>

      {videoSrc && (
        <div className="clip-preview-controls">
          <button
            className="clip-ctrl-btn"
            aria-label="Back 5 seconds"
            title="Back 5 seconds"
            onClick={() => {
              previewStopAtMsRef.current = null
              seekToMs(Math.max(0, playheadMs - 5000))
            }}
          >
            -5s
          </button>
          <button
            className="clip-ctrl-btn clip-ctrl-btn--accent clip-preview-play-btn"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            title={isPlaying ? 'Pause' : 'Play'}
            onClick={handleTogglePlayback}
          >
            {isPlaying ? '\u23F8' : '\u25B6'}
          </button>
          <button
            className="clip-ctrl-btn"
            aria-label="Forward 5 seconds"
            title="Forward 5 seconds"
            onClick={() => {
              previewStopAtMsRef.current = null
              seekToMs(Math.min(asset.durationMs, playheadMs + 5000))
            }}
          >
            +5s
          </button>
          <input
            className="clip-preview-slider"
            type="range"
            min={0}
            max={asset.durationMs}
            step={33}
            value={Math.max(0, Math.min(playheadMs, asset.durationMs))}
            onChange={(e) => {
              previewStopAtMsRef.current = null
              seekToMs(Number(e.target.value))
            }}
          />
          <span className="clip-preview-time">
            {formatTime(playheadMs)} / {formatTime(asset.durationMs)}
          </span>
          <div className="clip-preview-volume">
            <button
              className="clip-preview-volume-btn"
              type="button"
              onClick={() => setPreviewVolume((value) => (value === 0 ? 0.85 : 0))}
              title={previewVolume === 0 ? 'Unmute preview' : 'Mute preview'}
              aria-label={previewVolume === 0 ? 'Unmute preview' : 'Mute preview'}
            >
              {previewVolume === 0 ? <VolumeOffIcon /> : <VolumeOnIcon />}
            </button>
            <input
              className="clip-preview-volume-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={previewVolume}
              onChange={(e) => setPreviewVolume(Number(e.target.value))}
            />
          </div>
        </div>
      )}

      <Timeline
        durationMs={asset.durationMs}
        startMs={trimStart}
        endMs={trimEnd}
        playheadMs={playheadMs}
        onChangeStart={setTrimStart}
        onChangeEnd={setTrimEnd}
        onSeek={seekToMs}
      />
      <div className="clip-editor-dock">
        <div className="clip-editor-dock-main">
          <div className="clip-editor-dock-section clip-editor-dock-section--trim">
            <span className="clip-editor-dock-label">Range</span>
            <div className="clip-inline-time-inputs">
              <div className="clip-time-field">
                <input
                  value={formatTime(trimStart)}
                  onChange={(e) => {
                    const ms = parseTime(e.target.value)
                    if (ms !== null && ms >= 0 && ms < trimEnd) setTrimStart(ms)
                  }}
                  onBlur={(e) => {
                    const ms = parseTime(e.target.value)
                    if (ms !== null && ms >= 0 && ms < trimEnd) setTrimStart(ms)
                  }}
                />
              </div>
              <span className="clip-time-separator">{'\u2192'}</span>
              <div className="clip-time-field">
                <input
                  value={formatTime(trimEnd)}
                  onChange={(e) => {
                    const ms = parseTime(e.target.value)
                    if (ms !== null && ms > trimStart && ms <= asset.durationMs) setTrimEnd(ms)
                  }}
                  onBlur={(e) => {
                    const ms = parseTime(e.target.value)
                    if (ms !== null && ms > trimStart && ms <= asset.durationMs) setTrimEnd(ms)
                  }}
                />
              </div>
            </div>
          </div>

          <div className="clip-editor-dock-section clip-editor-dock-section--frame">
            <span className="clip-editor-dock-label">Framing</span>
            <div className="clip-framing-inline">
              <button
                className={`clip-framing-trigger ${isFramingMode ? 'clip-framing-trigger--active' : ''}`}
                onClick={() => setIsFramingMode((value) => !value)}
                type="button"
              >
                {isFramingMode ? 'Done' : 'Reframe'}
              </button>
              <div className={`clip-framing-presets ${isFramingMode ? 'clip-framing-presets--active' : ''}`}>
                <div className="clip-framing-group">
                  <button
                    className={`clip-framing-chip ${framingPreset === 'source' ? 'clip-framing-chip--selected' : ''}`}
                    onClick={() => applyFraming('source', zoomLevel)}
                    type="button"
                  >
                    Free
                  </button>
                  <button
                    className={`clip-framing-chip ${framingPreset === '16:9' ? 'clip-framing-chip--selected' : ''}`}
                    onClick={() => applyFraming('16:9', zoomLevel)}
                    type="button"
                  >
                    16:9
                  </button>
                  <button
                    className={`clip-framing-chip ${framingPreset === '9:16' ? 'clip-framing-chip--selected' : ''}`}
                    onClick={() => applyFraming('9:16', zoomLevel)}
                    type="button"
                  >
                    9:16
                  </button>
                  <button
                    className={`clip-framing-chip ${framingPreset === '1:1' ? 'clip-framing-chip--selected' : ''}`}
                    onClick={() => applyFraming('1:1', zoomLevel)}
                    type="button"
                  >
                    1:1
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="clip-editor-dock-section clip-editor-dock-section--zoom">
            <span className="clip-editor-dock-label">Zoom</span>
            <div className="clip-zoom-readout">
              <input
                className="clip-zoom-input"
                value={zoomInputValue}
                onChange={(e) => handleZoomInputChange(e.target.value)}
                onFocus={() => setIsZoomInputFocused(true)}
                onBlur={(e) => {
                  setIsZoomInputFocused(false)
                  commitZoomInput(e.target.value)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setIsZoomInputFocused(false)
                    commitZoomInput((e.target as HTMLInputElement).value)
                    ;(e.target as HTMLInputElement).blur()
                  }
                  if (e.key === 'Escape') {
                    setIsZoomInputFocused(false)
                    setZoomInputValue(String(Math.round(zoomLevel * 100)))
                    ;(e.target as HTMLInputElement).blur()
                  }
                }}
              />
              <span className="clip-zoom-unit">%</span>
            </div>
          </div>

          <div className="clip-editor-dock-section clip-editor-dock-section--audio">
            <span className="clip-editor-dock-label">Clip Audio</span>
            <label className="clip-audio-switch">
              <input
                type="checkbox"
                checked={audioMode === 'mute'}
                onChange={(e) => setAudioMode(e.target.checked ? 'mute' : 'inherit')}
              />
              <span className="clip-audio-switch-track" />
              <span className="clip-audio-switch-label">Mute Clip</span>
            </label>
          </div>
        </div>

        <div className="clip-editor-dock-actions">
          <div className="clip-editor-dock-status">
            <span className="clip-editor-dock-status-label">
              {selectedClipId ? 'Editing selected clip' : 'Ready to create a clip'}
            </span>
            <span className="clip-editor-dock-status-value">
              {selectedClipId
                ? `${formatTime(trimStart)} → ${formatTime(trimEnd)}`
                : `${formatTime(currentSelectionDuration)} selected`}
            </span>
          </div>
          <div className="clip-editor-dock-buttons">
            <button
              className="clip-ctrl-btn clip-ctrl-btn--accent clip-editor-dock-primary"
              onClick={selectedClipId ? handleUpdateClip : handleCreateClip}
            >
              {selectedClipId ? 'Update Clip' : 'Create Clip'}
            </button>
            <button
              className="clip-ctrl-btn"
              onClick={handlePreviewSelection}
              disabled={!selectedClipId}
            >
              Preview
            </button>
            <button
              className="clip-ctrl-btn"
              onClick={handleSplit}
              disabled={!selectedClipId || !canSplit}
              title={
                !selectedClipId
                  ? 'Select a clip first'
                  : canSplit
                    ? 'Split selected clip at playhead position'
                    : 'Move playhead inside selected clip'
              }
            >
              Split
            </button>
            <button
              className="clip-ctrl-btn"
              onClick={resetEditorSelection}
              disabled={!selectedClipId}
            >
              Done
            </button>
          </div>
        </div>
      </div>

      <div className="clip-list">
        <div className="clip-list-title">
          Clips ({clips.length})
        </div>
        {clips.length === 0 ? (
          <div className="clip-list-empty">No clips created yet</div>
        ) : (
          clips.map((clip) => (
            <div
              key={clip.id}
              className={`clip-list-item ${selectedClipId === clip.id ? 'clip-list-item--selected' : ''}`}
              onClick={() => setSelectedClipId(clip.id === selectedClipId ? null : clip.id)}
            >
              <div className="clip-list-item-info">
                <span className="clip-list-item-range">
                  {formatTime(clip.startMs)} {'\u2192'} {formatTime(clip.endMs)}
                </span>
                <span className="clip-list-item-duration">
                  {formatTime(clip.endMs - clip.startMs)}
                  {clip.audioMode === 'mute' ? ' \u00B7 Muted' : ''}
                </span>
              </div>
              <div className="clip-list-item-actions">
                <button
                  className="clip-list-item-btn clip-list-item-btn--danger"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleDeleteClip(clip.id)
                  }}
                  title="Delete clip"
                >
                  {'\u2715'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
