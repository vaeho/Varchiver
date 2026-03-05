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
  const [zoomPreset, setZoomPreset] = useState<string>('none')
  const [cropEnabled, setCropEnabled] = useState(false)
  const [cropX, setCropX] = useState(0)
  const [cropY, setCropY] = useState(0)
  const [cropW, setCropW] = useState(0)
  const [cropH, setCropH] = useState(0)
  const [videoSrc, setVideoSrc] = useState<string | null>(null)
  const [proxyGenerating, setProxyGenerating] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const autoRecoveryTried = useRef(false)
  const pendingSeekMsRef = useRef<number | null>(null)
  const previewStopAtMsRef = useRef<number | null>(null)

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
    setZoomPreset('none')
    setCropEnabled(false)
    setCropX(0)
    setCropY(0)
    setCropW(asset.width)
    setCropH(asset.height)
    setIsPlaying(false)
    autoRecoveryTried.current = false
  }, [asset.id, asset.durationMs, asset.width, asset.height])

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

  // When selecting a clip, load its trim range and edit params
  useEffect(() => {
    if (selectedClipId) {
      const clip = clips.find((c) => c.id === selectedClipId)
      if (clip) {
        setTrimStart(clip.startMs)
        setTrimEnd(clip.endMs)
        seekToMs(clip.startMs)
        setAudioMode(clip.audioMode === 'mute' ? 'mute' : 'inherit')
        setZoomPreset(clip.zoomPreset || 'none')
        if (clip.cropRegion) {
          try {
            const crop = JSON.parse(clip.cropRegion)
            setCropEnabled(true)
            setCropX(crop.x ?? 0)
            setCropY(crop.y ?? 0)
            setCropW(crop.width ?? asset.width)
            setCropH(crop.height ?? asset.height)
          } catch {
            setCropEnabled(false)
          }
        } else {
          setCropEnabled(false)
        }
      }
    }
  }, [selectedClipId, clips, asset.width, asset.height, seekToMs])

  useEffect(() => {
    if (playheadMs < trimStart) {
      seekToMs(trimStart)
      return
    }
    if (playheadMs > trimEnd) {
      seekToMs(trimEnd)
    }
  }, [trimStart, trimEnd, seekToMs]) // only re-evaluate when trim bounds change

  const buildClipParams = () => {
    const params: Record<string, unknown> = {
      assetId: asset.id,
      startMs: trimStart,
      endMs: trimEnd,
      audioMode,
      zoomPreset: zoomPreset !== 'none' ? zoomPreset : null,
      cropRegion: cropEnabled
        ? JSON.stringify({ x: cropX, y: cropY, width: cropW, height: cropH })
        : null,
    }
    return params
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
      audioMode: selectedClip.audioMode,
      cropRegion: selectedClip.cropRegion,
      zoomPreset: selectedClip.zoomPreset,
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
      setSelectedClipId(null)
      setTrimStart(0)
      setTrimEnd(asset.durationMs)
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
      zoomPreset: zoomPreset !== 'none' ? zoomPreset : null,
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

      <div className="clip-editor-preview">
        {videoSrc ? (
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
      <div className="clip-timeline-actions">
        <div className="clip-inline-time-inputs">
          <div className="clip-time-field">
            <label>In</label>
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
            <label>Out</label>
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
        {!selectedClipId && (
          <button className="clip-ctrl-btn clip-ctrl-btn--accent" onClick={handleCreateClip}>
            Create Clip
          </button>
        )}
      </div>

      <div className="clip-audio-toggle">
        <span className="clip-audio-label">Audio:</span>
        <select
          className="clip-audio-select"
          value={audioMode}
          onChange={(e) => setAudioMode(e.target.value as 'inherit' | 'mute')}
        >
          <option value="inherit">Keep Original</option>
          <option value="mute">Mute</option>
        </select>
      </div>

      <div className="clip-audio-toggle">
        <span className="clip-audio-label">Zoom:</span>
        <select
          className="clip-audio-select"
          value={zoomPreset}
          onChange={(e) => setZoomPreset(e.target.value)}
        >
          <option value="none">None</option>
          <option value="1.5x">1.5x</option>
          <option value="2x">2x</option>
        </select>
      </div>

      <div className="clip-audio-toggle">
        <span className="clip-audio-label">Crop:</span>
        <select
          className="clip-audio-select"
          value={cropEnabled ? 'on' : 'off'}
          onChange={(e) => {
            const on = e.target.value === 'on'
            setCropEnabled(on)
            if (on) {
              setCropW(asset.width)
              setCropH(asset.height)
              setCropX(0)
              setCropY(0)
            }
          }}
        >
          <option value="off">Off</option>
          <option value="on">Custom</option>
        </select>
      </div>

      {cropEnabled && (
        <div className="clip-editor-time-inputs" style={{ flexWrap: 'wrap' }}>
          <div className="clip-time-field">
            <label>X</label>
            <input
              type="number"
              value={cropX}
              onChange={(e) => setCropX(Number(e.target.value))}
              min={0}
              max={asset.width}
              style={{ width: 60 }}
            />
          </div>
          <div className="clip-time-field">
            <label>Y</label>
            <input
              type="number"
              value={cropY}
              onChange={(e) => setCropY(Number(e.target.value))}
              min={0}
              max={asset.height}
              style={{ width: 60 }}
            />
          </div>
          <div className="clip-time-field">
            <label>W</label>
            <input
              type="number"
              value={cropW}
              onChange={(e) => setCropW(Number(e.target.value))}
              min={1}
              max={asset.width}
              style={{ width: 60 }}
            />
          </div>
          <div className="clip-time-field">
            <label>H</label>
            <input
              type="number"
              value={cropH}
              onChange={(e) => setCropH(Number(e.target.value))}
              min={1}
              max={asset.height}
              style={{ width: 60 }}
            />
          </div>
        </div>
      )}

      {selectedClipId && (
        <div className="clip-editor-controls">
          <button className="clip-ctrl-btn clip-ctrl-btn--accent" onClick={handleUpdateClip}>
            Update Clip
          </button>
          <button className="clip-ctrl-btn" onClick={handlePreviewSelection}>
            Preview Clip
          </button>
          <button
            className="clip-ctrl-btn"
            onClick={handleSplit}
            disabled={!canSplit}
            title={canSplit ? 'Split selected clip at playhead position' : 'Move playhead inside selected clip'}
          >
            Split Selected Clip
          </button>
          <button
            className="clip-ctrl-btn"
            onClick={() => {
              setSelectedClipId(null)
              setTrimStart(0)
              setTrimEnd(asset.durationMs)
              setAudioMode('inherit')
              previewStopAtMsRef.current = null
            }}
          >
            Deselect
          </button>
        </div>
      )}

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
