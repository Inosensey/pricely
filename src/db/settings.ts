import { db } from './db'
import type { AppSettings } from './types'

export const DEFAULT_SETTINGS: AppSettings = {
  businessName: '',
  currency: 'PHP',
  defaultStrategy: { type: 'markup', rate: 0.3 },
}

/** Saved settings merged over the defaults, so new settings added later always have a value. */
export async function getSettings(): Promise<AppSettings> {
  const row = await db.settings.get('app')
  return { ...DEFAULT_SETTINGS, ...row?.value }
}

export async function saveSettings(patch: Partial<AppSettings>): Promise<void> {
  const current = await getSettings()
  await db.settings.put({ key: 'app', value: { ...current, ...patch } })
}
