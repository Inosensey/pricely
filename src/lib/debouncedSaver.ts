/**
 * Autosave logic, kept free of React so it can be tested on its own.
 *
 * "Debounced" = wait until the person pauses typing for `delayMs`, then save once,
 * instead of writing to the database on every keystroke.
 */

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export type DebouncedSaver<Value> = {
  /** Call on every change. Saves `delayMs` after the LAST call. */
  schedule: (value: Value) => void
  /** Save right now if anything is waiting. Used when the form closes or the tab hides. */
  flush: () => Promise<void>
  hasPending: () => boolean
}

export function createDebouncedSaver<Value>(options: {
  save: (value: Value) => Promise<void>
  delayMs: number
  onStatusChange: (status: SaveStatus) => void
}): DebouncedSaver<Value> {
  const { save, delayMs, onStatusChange } = options

  let timerId: ReturnType<typeof setTimeout> | undefined
  let pending: { value: Value } | undefined
  // Saves run one after another, so an older value can never overwrite a newer one.
  let saveQueue: Promise<void> = Promise.resolve()

  function flush(): Promise<void> {
    if (timerId !== undefined) {
      clearTimeout(timerId)
      timerId = undefined
    }
    if (!pending) return saveQueue

    const valueToSave = pending.value
    pending = undefined
    saveQueue = saveQueue
      .then(() => save(valueToSave))
      .then(() => {
        if (!pending) onStatusChange('saved')
      })
      .catch(() => onStatusChange('error'))
    return saveQueue
  }

  function schedule(value: Value) {
    pending = { value }
    onStatusChange('saving')
    if (timerId !== undefined) clearTimeout(timerId)
    timerId = setTimeout(() => {
      void flush()
    }, delayMs)
  }

  return { schedule, flush, hasPending: () => pending !== undefined }
}
