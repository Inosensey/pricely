import { useRegisterSW } from 'virtual:pwa-register/react'
import { copy } from '../copy'

const text = copy.update
const HOUR = 60 * 60 * 1000

/**
 * "A new version is ready" message for someone who has the app open.
 * The new version waits quietly until they tap Reload, so it never reloads in the middle of typing.
 * It also checks for updates every hour, and whenever the app comes back to the screen.
 */
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => void registration.update().catch(() => {}) // fails while offline: that is fine
      setInterval(check, HOUR)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
    },
  })

  if (!needRefresh) return null

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-20 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent bg-card p-4 shadow-lg md:inset-x-auto md:bottom-4 md:right-4 md:w-96"
    >
      <span className="text-sm font-medium">{text.ready}</span>
      <span className="flex items-center gap-2">
        <button type="button" className="btn-ghost" onClick={() => setNeedRefresh(false)}>
          {text.later}
        </button>
        <button type="button" className="btn-primary px-4! py-2!" onClick={() => void updateServiceWorker(true)}>
          {text.reload}
        </button>
      </span>
    </div>
  )
}
