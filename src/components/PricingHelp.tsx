import { useRef } from 'react'
import { copy } from '../copy'

const text = copy.pricing.help

/** A "?" button that opens a pop-up explaining the three pricing cards. Nothing is saved. */
export default function PricingHelp() {
  const dialogRef = useRef<HTMLDialogElement>(null)

  return (
    <>
      <button
        type="button"
        className="mt-2 text-sm font-semibold text-accent hover:text-accent-hover"
        onClick={() => dialogRef.current?.showModal()}
      >
        {text.button}
      </button>

      {/* <dialog> gives us Esc to close and keyboard focus kept inside, for free */}
      <dialog
        ref={dialogRef}
        aria-labelledby="pricing-help-title"
        onClick={(event) => {
          // a click on the dark area behind the box closes it
          if (event.target === dialogRef.current) dialogRef.current?.close()
        }}
        className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-xl border border-line bg-card p-0 text-ink backdrop:bg-black/70"
      >
        {/* stays at the top while the rest scrolls, so the close button is always reachable */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 bg-card px-5 pb-2 pt-5">
          <h2
            id="pricing-help-title"
            tabIndex={-1}
            autoFocus
            className="text-2xl font-extrabold tracking-tight outline-none"
          >
            {text.title}
          </h2>
          <button
            type="button"
            aria-label={text.closeLabel}
            onClick={() => dialogRef.current?.close()}
            className="-mr-2 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl text-ink-muted transition-colors hover:bg-elevated hover:text-ink"
          >
            <span aria-hidden>✕</span>
          </button>
        </div>

        <div className="space-y-5 px-5 pb-5">
          <p className="text-[13px] leading-relaxed text-ink-muted">{text.intro}</p>

          <Example title={text.markup.title} price={text.markup.price} body={text.markup.body} />

          <Example title={text.margin.title} price={text.margin.price} body={text.margin.body}>
            <div className="space-y-2 rounded-lg border border-line bg-elevated p-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-ink-muted">{text.margin.keyTitle}</p>
              <p className="text-[13px] leading-relaxed">{text.margin.keyBody}</p>
              <p className="num text-xl font-bold">{text.margin.keyMath}</p>
              <p className="text-xs leading-relaxed text-ink-muted">{text.margin.check}</p>
            </div>
          </Example>

          <Example title={text.fixedProfit.title} price={text.fixedProfit.price} body={text.fixedProfit.body} />

          <p className="border-t border-line pt-4 text-[13px] leading-relaxed text-ink-muted">{text.fees}</p>

          <button type="button" className="btn-primary w-full" onClick={() => dialogRef.current?.close()}>
            {text.close}
          </button>
        </div>
      </dialog>
    </>
  )
}

function Example({
  title,
  price,
  body,
  children,
}: {
  title: string
  price: string
  body: string
  children?: React.ReactNode
}) {
  return (
    <section className="space-y-2 border-t border-line pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-bold">{title}</h3>
        <span className="num text-xl font-bold">
          <span className="sr-only">{text.priceLabel} </span>
          {price}
        </span>
      </div>
      <p className="text-[13px] leading-relaxed text-ink-muted">{body}</p>
      {children}
    </section>
  )
}
