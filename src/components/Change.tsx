import { formatPercent, formatPeso } from '../engine'
import { copy } from '../copy'

/**
 * Shows how a number moved, in colour AND with an arrow and the amount, so colour is never the only clue.
 *  - kind "price": a price or profit. Higher is good (green), lower is bad (red).
 *  - kind "cost":  an expense. Higher is bad (red), lower is good (green).
 */
export default function Change({ from, to, kind }: { from: number; to: number; kind: 'price' | 'cost' }) {
  const diff = to - from
  if (Math.abs(diff) < 0.5) return <span className="text-xs text-ink-muted">{copy.history.noChange}</span>
  const isUp = diff > 0
  const isGood = kind === 'price' ? isUp : !isUp
  return (
    <span className={`num whitespace-nowrap text-xs font-medium ${isGood ? 'text-profit' : 'text-loss'}`}>
      {isUp ? '▲' : '▼'} {formatPeso(Math.round(Math.abs(diff)))}
      {from > 0 && ` (${formatPercent(Math.abs(diff) / from, 1)})`}
    </span>
  )
}
