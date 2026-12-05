import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { changelog, CURRENT_VERSION } from '../changelog'
import { copy } from '../copy'
import { db } from '../db'
import { decideWhatsNew, readSeenVersion, writeSeenVersion } from '../lib/whatsNew'

const text = copy.whatsNew

/**
 * A pop-up that shows once after an update, listing what changed.
 * `blocked` keeps it away while the person is in the middle of something (like editing an item).
 * It waits, and shows on the next normal screen.
 */
export default function WhatsNew({ blocked }: { blocked: boolean }) {
  const [pending, setPending] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const release = changelog[0]

  useEffect(() => {
    let cancelled = false
    async function check() {
      const seen = readSeenVersion(CURRENT_VERSION)
      // An existing user and a brand new one both have no saved version. Having items tells them apart.
      const hasData = seen === null ? (await db.products.count()) > 0 : false
      const decision = decideWhatsNew(seen, CURRENT_VERSION, hasData)
      if (decision === 'silent') writeSeenVersion(CURRENT_VERSION)
      if (decision === 'show' && !cancelled) setPending(true)
    }
    void check()
    return () => {
      cancelled = true
    }
  }, [])

  const isOpen = pending && !blocked
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen && !dialog.open) dialog.showModal()
    if (!isOpen && dialog.open) dialog.close()
  }, [isOpen])

  function dismiss() {
    writeSeenVersion(CURRENT_VERSION)
    setPending(false)
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="whats-new-title"
      onClose={() => {
        // Esc, the ✕, "Got it" and a click outside all end up here
        if (pending) dismiss()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) dialogRef.current?.close()
      }}
      className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-xl border border-line bg-card p-0 text-ink backdrop:bg-black/70"
    >
      <div className="sticky top-0 z-10 flex items-start justify-between gap-3 bg-card px-5 pb-2 pt-5">
        <h2 id="whats-new-title" className="text-2xl font-extrabold tracking-tight">
          {text.title(release.version)}
        </h2>
        <button
          type="button"
          aria-label={text.close}
          onClick={() => dialogRef.current?.close()}
          className="-mr-2 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl text-ink-muted transition-colors hover:bg-elevated hover:text-ink"
        >
          <span aria-hidden>✕</span>
        </button>
      </div>

      <div className="space-y-5 px-5 pb-5">
        <p className="text-sm text-ink-muted">{text.intro}</p>
        <ul className="space-y-4">
          {release.items.map((item) => (
            <li key={item.title} className="space-y-1">
              <div className="font-semibold">{item.title}</div>
              <p className="text-sm text-ink-muted">{item.text}</p>
              {item.to && (
                <Link
                  to={item.to}
                  onClick={() => dialogRef.current?.close()}
                  className="text-sm font-semibold text-accent hover:text-accent-hover"
                >
                  {text.tryIt}
                </Link>
              )}
            </li>
          ))}
        </ul>
        <p className="text-xs text-ink-muted">{text.findLater}</p>
        <button type="button" className="btn-primary w-full" onClick={() => dialogRef.current?.close()}>
          {text.gotIt}
        </button>
      </div>
    </dialog>
  )
}
