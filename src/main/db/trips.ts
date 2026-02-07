// Trip CRUD operations
// E1-S1.1-T01: Trip create/open/list

import { eq } from 'drizzle-orm'
import { getDatabase } from './index'
import { trips } from './schema'
import { randomUUID } from 'crypto'

export interface CreateTripInput {
  name: string
  date?: string
}

export interface UpdateTripInput {
  name?: string
  date?: string
  playlistAutoEnabled?: boolean
}

export function createTrip(input: CreateTripInput) {
  const db = getDatabase()
  const id = randomUUID()
  const now = new Date().toISOString()

  db.insert(trips)
    .values({
      id,
      name: input.name,
      date: input.date || null,
      createdAt: now,
      updatedAt: now,
    })
    .run()

  return db.select().from(trips).where(eq(trips.id, id)).get()
}

export function listTrips() {
  const db = getDatabase()
  return db.select().from(trips).orderBy(trips.createdAt).all()
}

export function getTrip(id: string) {
  const db = getDatabase()
  return db.select().from(trips).where(eq(trips.id, id)).get()
}

export function updateTrip(id: string, input: UpdateTripInput) {
  const db = getDatabase()
  const now = new Date().toISOString()
  const values: Record<string, unknown> = { updatedAt: now }

  if (input.name !== undefined) values.name = input.name
  if (input.date !== undefined) values.date = input.date
  if (input.playlistAutoEnabled !== undefined) values.playlistAutoEnabled = input.playlistAutoEnabled

  db.update(trips).set(values).where(eq(trips.id, id)).run()
  return db.select().from(trips).where(eq(trips.id, id)).get()
}

export function deleteTrip(id: string) {
  const db = getDatabase()
  db.delete(trips).where(eq(trips.id, id)).run()
}
