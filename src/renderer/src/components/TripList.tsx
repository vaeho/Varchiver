// Trip list component for the Library panel
// E1-S1.1-T01: Trip create/open/list UI

import { useState, useEffect, useCallback } from 'react'
import './TripList.css'

interface Trip {
  id: string
  name: string
  date: string | null
  createdAt: string
  updatedAt: string
}

interface TripListProps {
  onSelectTrip?: (trip: Trip | null) => void
  selectedTripId?: string | null
  createToggleSignal?: number
  onCreateVisibilityChange?: (visible: boolean) => void
}

export function TripList({
  onSelectTrip,
  selectedTripId,
  createToggleSignal = 0,
  onCreateVisibilityChange,
}: TripListProps) {
  const [trips, setTrips] = useState<Trip[]>([])
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDate, setNewDate] = useState('')
  const [menuTripId, setMenuTripId] = useState<string | null>(null)
  const [editingTripId, setEditingTripId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editDate, setEditDate] = useState('')

  const loadTrips = useCallback(async () => {
    const result = (await window.electron.listTrips()) as Trip[]
    setTrips(result)
  }, [])

  useEffect(() => {
    loadTrips()
  }, [loadTrips])

  useEffect(() => {
    onCreateVisibilityChange?.(showCreate)
  }, [onCreateVisibilityChange, showCreate])

  useEffect(() => {
    if (createToggleSignal === 0) return
    setShowCreate((prev) => !prev)
    setMenuTripId(null)
    if (editingTripId) cancelEdit()
  }, [createToggleSignal, editingTripId])

  const handleCreate = async () => {
    if (!newName.trim()) return
    await window.electron.createTrip({
      name: newName.trim(),
      date: newDate || undefined,
    })
    setNewName('')
    setNewDate('')
    setShowCreate(false)
    loadTrips()
  }

  const handleDelete = async (id: string) => {
    const trip = trips.find((t) => t.id === id)
    const confirmed = window.confirm(`Delete trip "${trip?.name || 'Untitled Trip'}"?`)
    if (!confirmed) return

    await window.electron.deleteTrip(id)
    if (selectedTripId === id) {
      onSelectTrip?.(null)
    }
    if (menuTripId === id) {
      setMenuTripId(null)
    }
    if (editingTripId === id) {
      cancelEdit()
    }
    loadTrips()
  }

  const startEdit = (trip: Trip) => {
    setEditingTripId(trip.id)
    setEditName(trip.name)
    setEditDate(trip.date || '')
    setShowCreate(false)
    setMenuTripId(null)
  }

  const handleSaveEdit = async () => {
    if (!editingTripId || !editName.trim()) return
    await window.electron.updateTrip(editingTripId, {
      name: editName.trim(),
      date: editDate || undefined,
    })
    setEditingTripId(null)
    setEditName('')
    setEditDate('')
    loadTrips()
  }

  const cancelEdit = () => {
    setEditingTripId(null)
    setEditName('')
    setEditDate('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleCreate()
    if (e.key === 'Escape') {
      setShowCreate(false)
      setNewName('')
      setNewDate('')
    }
  }

  return (
    <div className="trip-list" onClick={() => setMenuTripId(null)}>
      {showCreate && (
        <div className="trip-create-form">
          <input
            className="trip-create-input"
            type="text"
            placeholder="Trip name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
          />
          <input
            className="trip-create-input"
            type="date"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button
            className="trip-create-submit"
            onClick={handleCreate}
            disabled={!newName.trim()}
          >
            Create
          </button>
        </div>
      )}

      {trips.length === 0 && !showCreate && (
        <div className="trip-list-empty">
          <p>No trips yet</p>
          <p className="trip-list-empty-hint">Click + to create your first trip</p>
        </div>
      )}

      <div className="trip-list-items">
        {trips.map((trip) => (
          editingTripId === trip.id ? (
            <div
              key={trip.id}
              className="trip-item trip-item--editing"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="trip-inline-edit">
                <input
                  className="trip-inline-edit-input"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSaveEdit()
                    if (e.key === 'Escape') cancelEdit()
                  }}
                  autoFocus
                />
                <input
                  className="trip-inline-edit-input"
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSaveEdit()
                    if (e.key === 'Escape') cancelEdit()
                  }}
                />
              </div>
              <div className="trip-inline-actions">
                <button
                  className="trip-inline-btn trip-inline-btn--save"
                  onClick={() => {
                    void handleSaveEdit()
                  }}
                  disabled={!editName.trim()}
                >
                  Save
                </button>
                <button className="trip-inline-btn" onClick={cancelEdit}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div
              key={trip.id}
              className={`trip-item ${selectedTripId === trip.id ? 'trip-item--selected' : ''}`}
              onClick={() => onSelectTrip?.(trip)}
              onContextMenu={(e) => {
                e.preventDefault()
                setMenuTripId(trip.id)
              }}
            >
              <div className="trip-item-info">
                <span className="trip-item-name">{trip.name}</span>
                {trip.date && <span className="trip-item-date">{trip.date}</span>}
              </div>
              <div className="trip-item-actions">
                <button
                  className="trip-item-menu-toggle"
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenuTripId((prev) => (prev === trip.id ? null : trip.id))
                  }}
                  title="Trip actions"
                  aria-label="Trip actions"
                >
                  {'\u22EF'}
                </button>
                {menuTripId === trip.id && (
                  <div
                    className="trip-item-menu"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="trip-item-menu-btn"
                      onClick={() => startEdit(trip)}
                    >
                      Edit
                    </button>
                    <button
                      className="trip-item-menu-btn trip-item-menu-btn--danger"
                      onClick={() => {
                        void handleDelete(trip.id)
                      }}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        ))}
      </div>
    </div>
  )
}
