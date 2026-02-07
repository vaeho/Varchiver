// Sequence CRUD and item management
// E3-S3.2: Sequencing and merge export

import { eq, asc } from 'drizzle-orm'
import { getDatabase } from './index'
import { sequences, sequenceItems } from './schema'
import { randomUUID } from 'crypto'

export type SequenceRow = typeof sequences.$inferSelect
export type SequenceItemRow = typeof sequenceItems.$inferSelect

export function createSequence(tripId: string, name: string): SequenceRow {
  const db = getDatabase()
  const id = randomUUID()

  db.insert(sequences)
    .values({ id, tripId, name })
    .run()

  return db.select().from(sequences).where(eq(sequences.id, id)).get()!
}

export function listSequencesByTrip(tripId: string): SequenceRow[] {
  const db = getDatabase()
  return db.select().from(sequences).where(eq(sequences.tripId, tripId)).all()
}

export function getSequence(id: string): SequenceRow | undefined {
  const db = getDatabase()
  return db.select().from(sequences).where(eq(sequences.id, id)).get()
}

export function updateSequence(id: string, name: string): SequenceRow | undefined {
  const db = getDatabase()
  db.update(sequences).set({ name }).where(eq(sequences.id, id)).run()
  return db.select().from(sequences).where(eq(sequences.id, id)).get()
}

export function deleteSequence(id: string): void {
  const db = getDatabase()
  db.delete(sequences).where(eq(sequences.id, id)).run()
}

// Sequence items (ordered clips)

export function getSequenceItems(sequenceId: string): SequenceItemRow[] {
  const db = getDatabase()
  return db
    .select()
    .from(sequenceItems)
    .where(eq(sequenceItems.sequenceId, sequenceId))
    .orderBy(asc(sequenceItems.orderIndex))
    .all()
}

export function addClipToSequence(sequenceId: string, clipId: string): SequenceItemRow {
  const db = getDatabase()
  const id = randomUUID()

  // Get next order index
  const existing = getSequenceItems(sequenceId)
  const nextIndex = existing.length > 0 ? existing[existing.length - 1].orderIndex + 1 : 0

  db.insert(sequenceItems)
    .values({ id, sequenceId, clipId, orderIndex: nextIndex })
    .run()

  return db.select().from(sequenceItems).where(eq(sequenceItems.id, id)).get()!
}

export function removeSequenceItem(itemId: string): void {
  const db = getDatabase()
  db.delete(sequenceItems).where(eq(sequenceItems.id, itemId)).run()
}

export function reorderSequenceItems(sequenceId: string, clipIds: string[]): void {
  const db = getDatabase()
  const items = getSequenceItems(sequenceId)

  // Update order based on new clipIds order
  for (let i = 0; i < clipIds.length; i++) {
    const item = items.find((it) => it.clipId === clipIds[i])
    if (item) {
      db.update(sequenceItems)
        .set({ orderIndex: i })
        .where(eq(sequenceItems.id, item.id))
        .run()
    }
  }
}
