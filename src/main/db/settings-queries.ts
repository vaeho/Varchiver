// Settings CRUD operations
// E1-S1.1-T01 + E1-S1.2: Settings persistence

import { eq } from 'drizzle-orm'
import { getDatabase } from './index'
import { settings } from './schema'

export type SettingsRow = typeof settings.$inferSelect
export type SettingsUpdate = Partial<Omit<SettingsRow, 'id'>>

export function getSettings(): SettingsRow {
  const db = getDatabase()
  const row = db.select().from(settings).where(eq(settings.id, 1)).get()
  if (!row) {
    throw new Error('Settings row not found - database may not be initialized')
  }
  return row
}

export function updateSettings(input: SettingsUpdate): SettingsRow {
  const db = getDatabase()
  const values: Record<string, unknown> = {}

  for (const [key, val] of Object.entries(input)) {
    if (val !== undefined) {
      values[key] = val
    }
  }

  if (Object.keys(values).length > 0) {
    db.update(settings).set(values).where(eq(settings.id, 1)).run()
  }

  return getSettings()
}
