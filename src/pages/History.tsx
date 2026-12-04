import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import Change from '../components/Change'
import { copy } from '../copy'
import { createSnapshot, deleteSnapshot, listChannels, listProducts, listSharedHistory, listSnapshots } from '../db'
import { formatPeso } from '../engine'
import { buildSnapshotItems, withPrevious } from '../lib/history'
import { useSharedContext } from '../lib/useSharedContext'

const text = copy.history
const day = (at: number) => new Date(at).toLocaleDateString(undefined, { dateStyle: 'medium' })

export default function History() {
  const snapshots = useLiveQuery(() => listSnapshots(), [])
  const sharedHistory = useLiveQuery(() => listSharedHistory(), [])
  const products = useLiveQuery(() => listProducts(), [])
  const channels = useLiveQuery(() => listChannels(), [])
  const context = useSharedContext()
  const [name, setName] = useState('')
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; body: string } | null>(null)

  if (!snapshots || !sharedHistory || !products || !channels || !context) return null

  async function handleSave() {
    const { items, skipped } = buildSnapshotItems(products!, context!, channels!)
    if (items.length === 0) {
      setMessage({ kind: 'error', body: text.snapshots.nothingToSave })
      return
    }
    await createSnapshot(name, items)
    setName('')
    setMessage({
      kind: 'ok',
      body: `${text.snapshots.saved(items.length)}${skipped > 0 ? ` ${text.snapshots.skipped(skipped)}` : ''}`,
    })
  }

  const expenseRows = withPrevious(sharedHistory, (a, b) => a.sharedId === b.sharedId).slice(0, 30)

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">{text.title}</h1>
        <p className="text-sm text-ink-muted">{text.intro}</p>
      </div>

      <section className="card space-y-4">
        <div className="space-y-1">
          <h2 className="font-semibold">{text.snapshots.title}</h2>
          <p className="text-sm text-ink-muted">{text.snapshots.intro}</p>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            void handleSave()
          }}
        >
          <input
            className="block min-w-0 flex-1 rounded-lg border border-line bg-elevated px-3 py-2 text-ink outline-none focus:border-accent"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={text.snapshots.namePlaceholder}
            aria-label={text.snapshots.nameLabel}
          />
          <button type="submit" className="btn-primary">
            {text.snapshots.save}
          </button>
        </form>
        {message && (
          <p className={`text-sm ${message.kind === 'ok' ? 'text-profit' : 'text-loss'}`} role="status">
            {message.kind === 'ok' ? '✓ ' : '✕ '}
            {message.body}
          </p>
        )}
        {snapshots.length === 0 ? (
          <p className="text-sm text-ink-muted">{text.snapshots.empty}</p>
        ) : (
          <ul className="space-y-3 border-t border-line pt-4">
            {snapshots.map((snapshot) => (
              <li key={snapshot.id} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-medium">{snapshot.name}</div>
                  <div className="text-xs text-ink-muted">
                    {day(snapshot.createdAt)} · {text.snapshots.itemCount(snapshot.items.length)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link to={`/history/${snapshot.id}`} className="btn-secondary !px-3 !py-1.5 text-sm">
                    {text.snapshots.compare}
                  </Link>
                  <button
                    className="btn-ghost text-loss"
                    onClick={() => {
                      if (window.confirm(text.snapshots.deleteConfirm(snapshot.name))) void deleteSnapshot(snapshot.id)
                    }}
                  >
                    {text.snapshots.delete}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card space-y-3">
        <div className="space-y-1">
          <h2 className="font-semibold">{text.expenses.title}</h2>
          <p className="text-sm text-ink-muted">{text.expenses.intro}</p>
          <p className="text-xs text-ink-muted">{text.compare.legend}</p>
        </div>
        {expenseRows.length === 0 ? (
          <p className="text-sm text-ink-muted">{text.expenses.empty}</p>
        ) : (
          <ul className="space-y-3">
            {expenseRows.map(({ entry, previous }) => (
              <li key={entry.id} className="space-y-0.5 border-t border-line pt-3 first:border-t-0 first:pt-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate font-medium">{entry.name}</span>
                  <span className="shrink-0 text-xs text-ink-muted">{day(entry.at)}</span>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="num text-ink-muted">
                    {previous
                      ? `${formatPeso(Math.round(previous.price))} → ${formatPeso(Math.round(entry.price))}`
                      : `${text.expenses.started} ${formatPeso(Math.round(entry.price))}`}
                    {` / ${entry.per}`}
                  </span>
                  {previous && <Change from={previous.price} to={entry.price} kind="cost" />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
