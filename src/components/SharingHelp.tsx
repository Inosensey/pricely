import { copy } from '../copy'
import HelpDialog from './HelpDialog'

const text = copy.shared.help

/** Explains the two ways to share a monthly bill, with one simple example. */
export default function SharingHelp() {
  return (
    <HelpDialog
      buttonLabel={text.button}
      title={text.title}
      closeLabel={text.closeLabel}
      doneLabel={text.close}
      buttonClassName="-mt-2 block"
    >
      <p className="text-[13px] leading-relaxed text-ink-muted">{text.intro}</p>

      <section className="space-y-2 border-t border-line pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-base font-semibold">{text.spread.title}</h3>
          <span className="num text-base font-semibold">{text.spread.result}</span>
        </div>
        <p className="text-[13px] leading-relaxed text-ink-muted">{text.spread.body}</p>
        <div className="space-y-2 rounded-lg border border-line bg-elevated p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">{text.explanation}</p>
          <p className="num text-xl font-bold">{text.spread.math}</p>
          <p className="text-xs text-ink-muted">{text.spread.batchNote}</p>
        </div>
      </section>

      <section className="space-y-2 border-t border-line pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-base font-semibold">{text.perBatch.title}</h3>
          <span className="num text-base font-semibold">{text.perBatch.result}</span>
        </div>
        <p className="text-[13px] leading-relaxed text-ink-muted">{text.perBatch.body}</p>
      </section>

      <p className="text-[13px] leading-relaxed text-ink-muted">{text.tip}</p>
    </HelpDialog>
  )
}
