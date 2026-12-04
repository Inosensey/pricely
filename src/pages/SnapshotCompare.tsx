import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useParams } from 'react-router'
import Change from '../components/Change'
import { copy } from '../copy'
import { getSnapshot, listChannels, listProducts } from '../db'
import { formatPeso } from '../engine'
import { buildSnapshotItems } from '../lib/history'
import { useSharedContext } from '../lib/useSharedContext'

const text = copy.history
const money = (centavos: number | undefined) => (centavos === undefined ? '—' : formatPeso(Math.round(centavos)))

export default function SnapshotCompare() {
  const { snapshotId = '' } = useParams()
  const snapshot = useLiveQuery(() => getSnapshot(snapshotId), [snapshotId])
  const products = useLiveQuery(() => listProducts(), [])
  const channels = useLiveQuery(() => listChannels(), [])
  const context = useSharedContext()
  if (!products || !channels || !context) return null
  if (!snapshot) {
    return (
      <div className="space-y-3">
        <Link to="/history" className="btn-ghost -ml-3">
          {text.back}
        </Link>
      </div>
    )
  }

  const nowItems = new Map(buildSnapshotItems(products, context, channels).items.map((item) => [item.productId, item]))
  const thenIds = new Set(snapshot.items.map((item) => item.productId))
  const newItems = [...nowItems.values()].filter((item) => !thenIds.has(item.productId))
  const goneItems = snapshot.items.filter((item) => !nowItems.has(item.productId))
  const compared = snapshot.items.filter((item) => nowItems.has(item.productId))

  const costUp = compared.filter((item) => nowItems.get(item.productId)!.unitCost - item.unitCost >= 0.5).length
  const costDown = compared.filter((item) => item.unitCost - nowItems.get(item.productId)!.unitCost >= 0.5).length

  return (
    <div className="space-y-4">
      <Link to="/history" className="btn-ghost -ml-3">
        {text.back}
      </Link>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">{snapshot.name}</h1>
        <p className="text-sm text-ink-muted">
          {text.compare.title} · {new Date(snapshot.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
        </p>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {costUp > 0 && <span className="text-loss">▲ {text.compare.costUp(costUp)}</span>}
        {costDown > 0 && <span className="text-profit">▼ {text.compare.costDown(costDown)}</span>}
        {costUp === 0 && costDown === 0 && <span className="text-ink-muted">{text.compare.costSame}</span>}
      </div>
      <p className="text-xs text-ink-muted">{text.compare.legend}</p>

      <ul className="space-y-3">
        {compared.map((then) => {
          const now = nowItems.get(then.productId)!
          return (
            <li key={then.productId} className="card space-y-2">
              <div className="font-medium">{now.name || then.name}</div>
              <div className="space-y-2 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="whitespace-nowrap text-ink-muted">{text.price}</span>
                  <span className="num flex flex-wrap items-baseline justify-end gap-x-2">
                    <span className="text-ink-muted">
                      {money(then.sellingPrice)} → {money(now.sellingPrice)}
                    </span>
                    {then.sellingPrice !== undefined && now.sellingPrice !== undefined && (
                      <Change from={then.sellingPrice} to={now.sellingPrice} kind="price" />
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="whitespace-nowrap text-ink-muted">{text.costPerUnit}</span>
                  <span className="num flex flex-wrap items-baseline justify-end gap-x-2">
                    <span className="text-ink-muted">
                      {money(then.unitCost)} → {money(now.unitCost)}
                    </span>
                    <Change from={then.unitCost} to={now.unitCost} kind="cost" />
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="whitespace-nowrap text-ink-muted">{text.profitPerUnit}</span>
                  <span className="num flex flex-wrap items-baseline justify-end gap-x-2">
                    <span className="text-ink-muted">
                      {money(then.profit)} → {money(now.profit)}
                    </span>
                    {then.profit !== undefined && now.profit !== undefined && (
                      <Change from={then.profit} to={now.profit} kind="price" />
                    )}
                  </span>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {newItems.length > 0 && (
        <section className="space-y-1">
          <h2 className="text-sm font-semibold">{text.compare.newItems}</h2>
          <p className="text-sm text-ink-muted">{newItems.map((item) => item.name || '—').join(', ')}</p>
        </section>
      )}
      {goneItems.length > 0 && (
        <section className="space-y-1">
          <h2 className="text-sm font-semibold">{text.compare.goneItems}</h2>
          <p className="text-sm text-ink-muted">{goneItems.map((item) => item.name || '—').join(', ')}</p>
        </section>
      )}
    </div>
  )
}
