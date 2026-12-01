import { useRef, type ReactNode } from 'react'

type HelpDialogProps = {
  /** The small teal button that opens the pop-up, like "? How do these work?" */
  buttonLabel: string
  title: string
  closeLabel: string
  doneLabel: string
  /** Spacing around the button. The default suits a button sitting under an intro paragraph. */
  buttonClassName?: string
  children: ReactNode
}

/**
 * A "?" button that opens a pop-up with an explanation. Nothing is saved.
 * Uses the browser's own <dialog>, so Esc closes it and keyboard focus stays inside.
 * The title row stays at the top while the rest scrolls, so the ✕ is always reachable.
 */
export default function HelpDialog({
  buttonLabel,
  title,
  closeLabel,
  doneLabel,
  buttonClassName = 'mt-2',
  children,
}: HelpDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = `help-title-${title.replace(/\W+/g, '-').toLowerCase()}`

  return (
    <>
      <button
        type="button"
        className={`text-sm font-semibold text-accent hover:text-accent-hover ${buttonClassName}`}
        onClick={() => dialogRef.current?.showModal()}
      >
        {buttonLabel}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClick={(event) => {
          // a click on the dark area behind the box closes it
          if (event.target === dialogRef.current) dialogRef.current?.close()
        }}
        className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-xl border border-line bg-card p-0 text-ink backdrop:bg-black/70"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 bg-card px-5 pb-2 pt-5">
          <h2 id={titleId} tabIndex={-1} autoFocus className="text-2xl font-extrabold tracking-tight outline-none">
            {title}
          </h2>
          <button
            type="button"
            aria-label={closeLabel}
            onClick={() => dialogRef.current?.close()}
            className="-mr-2 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl text-ink-muted transition-colors hover:bg-elevated hover:text-ink"
          >
            <span aria-hidden>✕</span>
          </button>
        </div>

        <div className="space-y-5 px-5 pb-5">
          {children}
          <button type="button" className="btn-primary w-full" onClick={() => dialogRef.current?.close()}>
            {doneLabel}
          </button>
        </div>
      </dialog>
    </>
  )
}
