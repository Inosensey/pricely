/**
 * Decides what the "What's new" pop-up should do when the app opens.
 *  - 'none':   nothing to do (already seen this version).
 *  - 'silent': a brand new user. Nothing is "new" to them, so just remember the version.
 *  - 'show':   someone who used an older version. Show the pop-up.
 *
 * `seen` is the version saved on this device, or null if none is saved yet.
 * `hasData` says whether they already have items (that is how we tell a new user from an old one).
 */
export function decideWhatsNew(seen: string | null, current: string, hasData: boolean): 'none' | 'silent' | 'show' {
  if (seen === current) return 'none'
  if (seen === null && !hasData) return 'silent'
  return 'show'
}

const KEY = 'pricely.lastSeenVersion'

/**
 * The version whose pop-up was dismissed, kept on this device only.
 * Browsers can block storage (private windows, blocked site data). If it is blocked we pretend
 * the current version was seen, so the pop-up never repeats on every launch.
 */
export function readSeenVersion(current: string): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return current
  }
}

export function writeSeenVersion(version: string): void {
  try {
    localStorage.setItem(KEY, version)
  } catch {
    // nothing to do: see readSeenVersion
  }
}
