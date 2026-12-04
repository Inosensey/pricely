import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useParams } from 'react-router'
import Change from '../components/Change'
import { copy } from '../copy'
import { deleteItemHistoryEntry, getProduct, listItemHistory } from '../db'
import { formatPeso } from '../engine'
import { diffLines, withPrevious } from '../lib/history'

const text = copy.history
const when = (at: number) => new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const money = (centavos: number) => formatPeso(Math.round(centavos))

export default function ItemHistory() {
  const { productId = '' } = useParams()
  const product = useLiveQuery(() => getProduct(productId), [productId])
  const entries = useLiveQuery(() => listItemHistory(productId), [productId])
  if (!entries) return null
  const rows = withPrevious(entries)

  return (
    <div className="space-y-4">
      <Link to={`/products/${productId}`} className="btn-ghost -ml-3">
        {text.back}
      </Link>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">{text.item.title}</h1>
        {product && <p className="text-ink-muted">{product.name.trim()}</p>}
        <p className="text-sm text-ink-muted">{text.item.intro}</p>
      </div>
      <p className="text-xs text-ink-muted">{text.compare.legend}</p>

      {rows.length === 0 && <p className="text-sm text-ink-muted">{text.item.empty}</p>}

      <ul className="space-y-3">
        {rows.map(({ entry, previous }) => {
          const changedLines = previous ? diffLines(entry.lines, previous.lines) : []
          return (
            <li key={entry.id} className="card space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium">{when(entry.at)}</span>
                <div className="flex items-center gap-3">
                  {!previous && <span className="text-xs text-ink-muted">{text.item.first}</span>}
                  <button
                    className="text-xs text-loss hover:underline"
                    onClick={() => {
                      if (window.confirm(text.item.deleteConfirm)) void deleteItemHistoryEntry(entry.id)
                    }}
                  >
                    {text.item.delete}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="text-ink-muted">{text.price}</span>
                <span className="flex flex-wrap items-baseline justify-end gap-x-2">
                  {previous &&
                    previous.sellingPrice !== undefined &&
                    entry.sellingPrice !== undefined &&
                    previous.sellingPrice !== entry.sellingPrice && (
                      <span className="num text-ink-muted">{money(previous.sellingPrice)} →</span>
                    )}
                  <span className="num font-semibold">
                    {entry.sellingPrice !== undefined ? money(entry.sellingPrice) : text.noPrice}
                  </span>
                  {previous && entry.sellingPrice !== undefined && previous.sellingPrice !== undefined && (
                    <Change from={previous.sellingPrice} to={entry.sellingPrice} kind="price" />
                  )}
                </span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="text-ink-muted">{text.costPerUnit}</span>
                <span className="flex flex-wrap items-baseline justify-end gap-x-2">
                  {previous && <span className="num text-ink-muted">{money(previous.unitCost)} →</span>}
                  <span className="num font-semibold">{money(entry.unitCost)}</span>
                  {previous && <Change from={previous.unitCost} to={entry.unitCost} kind="cost" />}
                </span>
              </div>
              {changedLines.length > 0 && (
                <div className="space-y-1 border-t border-line pt-2">
                  <div className="text-xs text-ink-muted">{text.item.expensesChanged}</div>
                  {changedLines.map((change) => (
                    <div key={change.id} className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate">{change.name || '—'}</span>
                      {change.from !== undefined && change.to !== undefined ? (
                        <span className="flex flex-wrap items-baseline justify-end gap-x-2">
                          <span className="num text-xs text-ink-muted">
                            {money(change.from)} → {money(change.to)}
                          </span>
                          <Change from={change.from} to={change.to} kind="cost" />
                        </span>
                      ) : (
                        <span className="num whitespace-nowrap text-xs text-ink-muted">
                          {change.to !== undefined
                            ? `${text.item.added} ${money(change.to)}`
                            : `${text.item.removed} ${money(change.from ?? 0)}`}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
