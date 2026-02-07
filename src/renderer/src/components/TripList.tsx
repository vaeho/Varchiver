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
  onSelectTrip?: (trip: Trip) => void
  selectedTripId?: string | null
}

export function TripList({ onSelectTrip, selectedTripId }: TripListProps) {
  const [trips, setTrips] = useState<Trip[]>([])
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDate, setNewDate] = useState('')

  const loadTrips = useCallback(async () => {
    const result = (await window.electron.listTrips()) as Trip[]
    setTrips(result)
  }, [])

  useEffect(() => {
    loadTrips()
  }, [loadTrips])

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

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    await window.electron.deleteTrip(id)
    loadTrips()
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
    <div className="trip-list">
      <div className="trip-list-toolbar">
        <button
          className="trip-list-add-btn"
          onClick={() => setShowCreate(!showCreate)}
          title="Create new trip"
        >
          {showCreate ? '\u2715' : '+'}
        </button>
      </div>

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
          <div
            key={trip.id}
            className={`trip-item ${selectedTripId === trip.id ? 'trip-item--selected' : ''}`}
            onClick={() => onSelectTrip?.(trip)}
          >
            <div className="trip-item-info">
              <span className="trip-item-name">{trip.name}</span>
              {trip.date && <span className="trip-item-date">{trip.date}</span>}
            </div>
            <button
              className="trip-item-delete"
              onClick={(e) => handleDelete(trip.id, e)}
              title="Delete trip"
            >
              \u2715
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
