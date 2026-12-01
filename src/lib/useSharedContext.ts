import { useLiveQuery } from 'dexie-react-hooks'
import { getSettings, listSharedExpenses } from '../db'
import type { SharedContext } from './sharedCosts'

/**
 * The shared list and "units per month", kept up to date by itself.
 * Undefined for the first moment while they load. Screens should wait for it before showing numbers.
 */
export function useSharedContext(): SharedContext | undefined {
  const shared = useLiveQuery(() => listSharedExpenses(), [])
  const settings = useLiveQuery(() => getSettings(), [])
  if (!shared || !settings) return undefined
  return { shared, unitsPerMonth: settings.unitsPerMonth }
}
