// Sequence panel component for reorderable clip sequences
// E3-S3.2: Sequencing and merge export

import { useState, useEffect, useCallback } from 'react'
import './SequencePanel.css'

interface Sequence {
  id: string
  tripId: string
  name: string
  createdAt: string
}

interface SequenceItem {
  id: string
  sequenceId: string
  clipId: string
  orderIndex: number
}

interface Clip {
  id: string
  assetId: string
  startMs: number
  endMs: number
  audioMode: string
}

interface SequencePanelProps {
  tripId: string
  clips: Clip[]
  refreshKey?: number
}

function formatTime(ms: number): string {
  if (ms < 0) ms = 0
  const totalSec = ms / 1000
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${min}:${sec.toFixed(1).padStart(4, '0')}`
}

export function SequencePanel({ tripId, clips, refreshKey }: SequencePanelProps) {
  const [sequences, setSequences] = useState<Sequence[]>([])
  const [selectedSeqId, setSelectedSeqId] = useState<string | null>(null)
  const [seqItems, setSeqItems] = useState<Record<string, SequenceItem[]>>({})
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')

  const loadSequences = useCallback(async () => {
    const result = (await window.electron.listSequences(tripId)) as Sequence[]
    setSequences(result)

    // Load items for each sequence
    const itemMap: Record<string, SequenceItem[]> = {}
    for (const seq of result) {
      const items = (await window.electron.getSequenceItems(seq.id)) as SequenceItem[]
      itemMap[seq.id] = items
    }
    setSeqItems(itemMap)
  }, [tripId])

  useEffect(() => {
    loadSequences()
  }, [loadSequences, refreshKey])

  const handleCreate = async () => {
    const name = newName.trim()
    if (!name) return
    await window.electron.createSequence(tripId, name)
    setNewName('')
    setShowCreate(false)
    loadSequences()
  }

  const handleDeleteSequence = async (id: string) => {
    await window.electron.deleteSequence(id)
    if (selectedSeqId === id) setSelectedSeqId(null)
    loadSequences()
  }

  const handleAddClip = async (sequenceId: string, clipId: string) => {
    await window.electron.addClipToSequence(sequenceId, clipId)
    loadSequences()
  }

  const handleRemoveItem = async (itemId: string) => {
    await window.electron.removeSequenceItem(itemId)
    loadSequences()
  }

  const handleMoveItem = async (
    sequenceId: string,
    items: SequenceItem[],
    fromIndex: number,
    direction: 'up' | 'down'
  ) => {
    const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1
    if (toIndex < 0 || toIndex >= items.length) return

    const newOrder = [...items]
    const [moved] = newOrder.splice(fromIndex, 1)
    newOrder.splice(toIndex, 0, moved)

    await window.electron.reorderSequence(
      sequenceId,
      newOrder.map((it) => it.clipId)
    )
    loadSequences()
  }

  const getClipInfo = (clipId: string): Clip | undefined => {
    return clips.find((c) => c.id === clipId)
  }

  return (
    <div className="sequence-panel">
      <div className="sequence-panel-header">
        <span className="sequence-panel-title">Sequences</span>
        <button
          className="sequence-create-btn"
          onClick={() => setShowCreate(!showCreate)}
        >
          {showCreate ? 'Cancel' : 'New'}
        </button>
      </div>

      {showCreate && (
        <div className="sequence-create-form">
          <input
            className="sequence-create-input"
            placeholder="Sequence name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            autoFocus
          />
          <button className="sequence-create-submit" onClick={handleCreate}>
            Create
          </button>
        </div>
      )}

      <div className="sequence-list">
        {sequences.length === 0 && !showCreate ? (
          <div className="sequence-list-empty">
            Create a sequence to arrange clips for merge export
          </div>
        ) : (
          sequences.map((seq) => {
            const items = seqItems[seq.id] || []
            const isSelected = selectedSeqId === seq.id

            return (
              <div
                key={seq.id}
                className={`sequence-card ${isSelected ? 'sequence-card--selected' : ''}`}
              >
                <div
                  className="sequence-card-header"
                  onClick={() => setSelectedSeqId(isSelected ? null : seq.id)}
                >
                  <div>
                    <span className="sequence-card-name">{seq.name}</span>
                    <span className="sequence-card-count">
                      {items.length} clip{items.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="sequence-card-actions">
                    <button
                      className="sequence-card-btn sequence-card-btn--danger"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDeleteSequence(seq.id)
                      }}
                      title="Delete sequence"
                    >
                      {'\u2715'}
                    </button>
                  </div>
                </div>

                {isSelected && (
                  <div className="sequence-items">
                    {items.map((item, idx) => {
                      const clip = getClipInfo(item.clipId)
                      return (
                        <div key={item.id} className="sequence-item">
                          <span className="sequence-item-handle">
                            {'\u2630'}
                          </span>
                          <span className="sequence-item-index">{idx + 1}</span>
                          <span className="sequence-item-range">
                            {clip
                              ? `${formatTime(clip.startMs)} \u2192 ${formatTime(clip.endMs)}`
                              : 'Unknown clip'}
                          </span>
                          <button
                            className="sequence-item-remove"
                            onClick={() => handleRemoveItem(item.id)}
                            title="Remove from sequence"
                          >
                            {'\u2715'}
                          </button>
                        </div>
                      )
                    })}

                    {clips.length > 0 && (
                      <div className="sequence-add-drop">
                        <select
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'inherit',
                            font: 'inherit',
                            cursor: 'pointer',
                          }}
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              handleAddClip(seq.id, e.target.value)
                              e.target.value = ''
                            }
                          }}
                        >
                          <option value="">+ Add clip to sequence</option>
                          {clips.map((clip) => (
                            <option key={clip.id} value={clip.id}>
                              {formatTime(clip.startMs)} {'\u2192'}{' '}
                              {formatTime(clip.endMs)}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
