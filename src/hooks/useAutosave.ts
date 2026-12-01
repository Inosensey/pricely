import { useEffect, useRef, useState } from 'react'
import { createDebouncedSaver, type DebouncedSaver, type SaveStatus } from '../lib/debouncedSaver'

/**
 * Saves `value` whenever it changes (after a short pause in typing).
 *
 *  - The first non-null value is the one we just LOADED, so it is not saved back.
 *  - Anything still waiting is saved immediately when the form closes,
 *    or when the tab is hidden (switching apps on a phone).
 *
 * Returns the status for a small "Saving… / Saved ✓" label.
 */
export function useAutosave<Value>(
  value: Value | null,
  save: (value: Value) => Promise<void>,
  delayMs = 600,
): SaveStatus {
  const [status, setStatus] = useState<SaveStatus>('idle')
  const loadedValueRef = useRef<Value | null>(null)

  // Always call the newest `save`, even though the saver below is created only once
  const latestSaveRef = useRef(save)
  useEffect(() => {
    latestSaveRef.current = save
  })

  const saverRef = useRef<DebouncedSaver<Value> | null>(null)
  if (saverRef.current === null) {
    saverRef.current = createDebouncedSaver<Value>({
      save: (valueToSave) => latestSaveRef.current(valueToSave),
      delayMs,
      onStatusChange: setStatus,
    })
  }

  useEffect(() => {
    if (value === null) return
    if (loadedValueRef.current === null) {
      loadedValueRef.current = value
      return
    }
    if (value === loadedValueRef.current) return
    saverRef.current?.schedule(value)
  }, [value])

  useEffect(() => {
    const saver = saverRef.current
    if (!saver) return
    const saveNow = () => {
      void saver.flush()
    }
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') saveNow()
    }
    window.addEventListener('pagehide', saveNow)
    document.addEventListener('visibilitychange', saveWhenHidden)
    return () => {
      window.removeEventListener('pagehide', saveNow)
      document.removeEventListener('visibilitychange', saveWhenHidden)
      saveNow() // the form is closing: save whatever is still waiting
    }
  }, [])

  return status
}
