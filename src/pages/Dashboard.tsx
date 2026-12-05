import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import Change from '../components/Change'
import { formatPeso, formatPercent } from '../engine'
import { copy } from '../copy'
import {
  getActiveBusiness,
  getActiveBusinessId,
  listBusinessItemHistory,
  listChannels,
  listProducts,
  listSharedHistory,
  listSnapshots,
  switchBusiness,
} from '../db'
import {
  buildDashboardItems,
  buildRecentChanges,
  needsAttention,
  sortForDashboard,
  summarizeOtherBusinesses,
  type DashboardItem,
} from '../lib/dashboard'
import { formatSignedPeso } from '../lib/format'
import { useSharedContext } from '../lib/useSharedContext'

const text = copy.dashboard
const SHOWN_ITEMS = 5
const SHOWN_ATTENTION = 5
const SHOWN_CHANGES = 5
const DAY = 24 * 60 * 60 * 1000

const money = (centavos: number) => formatPeso(Math.round(centavos))
const day = (at: number) => new Date(at).toLocaleDateString(undefined, { dateStyle: 'medium' })

export default function Dashboard() {
  // useLiveQuery re-runs whenever the database changes, so this page
  // updates by itself after you add, edit or archive an item.
  const products = useLiveQuery(() => listProducts(), [])
  const channels = useLiveQuery(() => listChannels(), [])
  const business = useLiveQuery(() => getActiveBusiness(), [])
  const activeId = useLiveQuery(() => getActiveBusinessId(), [])
  const others = useLiveQuery(() => (activeId ? summarizeOtherBusinesses(activeId) : []), [activeId])
  const itemHistory = useLiveQuery(() => listBusinessItemHistory(), [])
  const sharedHistory = useLiveQuery(() => listSharedHistory(), [])
  const snapshots = useLiveQuery(() => listSnapshots(), [])
  const sharedContext = useSharedContext()

  if (!products || !channels || !sharedContext || !itemHistory || !sharedHistory || !snapshots) return null

  // Worked out fresh every time, at the price you actually charge. Shared expenses use today's price.
  const items = sortForDashboard(buildDashboardItems(products, sharedContext, channels))
  const finished = items.filter((item) => item.unitCost !== undefined)
  const incompleteCount = items.length - finished.length
  const averageUnitCost = finished.length
    ? Math.round(finished.reduce((total, item) => total + (item.unitCost ?? 0), 0) / finished.length)
    : 0
  const priced = items.filter((item) => item.margin !== undefined)
  const averageMargin = priced.length
    ? priced.reduce((total, item) => total + (item.margin ?? 0), 0) / priced.length
    : 0

  const attention = needsAttention(items)
  const changes = buildRecentChanges(itemHistory, sharedHistory, products, SHOWN_CHANGES)
  const lastSnapshot = snapshots[0]
  const daysSince = lastSnapshot ? Math.floor((Date.now() - lastSnapshot.createdAt) / DAY) : 0
  const snapshotWhen =
    daysSince <= 0 ? text.snapshot.today : daysSince === 1 ? text.snapshot.yesterday : text.snapshot.daysAgo(daysSince)

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{text.title}</h1>
        {business && <p className="text-sm text-ink-muted">{business.name}</p>}
      </div>

      {others && others.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-medium uppercase tracking-wide text-ink-muted">{text.otherBusinesses}</h2>
          <div className="flex flex-wrap gap-2">
            {others.map((other) => (
              <button
                key={other.id}
                type="button"
                onClick={() => void switchBusiness(other.id)}
                className="rounded-lg border border-line bg-surface px-3 py-2 text-left transition-colors hover:border-accent"
              >
                <span className="block text-sm font-medium text-accent">{other.name}</span>
                <span className="block text-xs text-ink-muted">
                  {text.otherItems(other.items)}
                  {other.attention > 0 && (
                    <span className="text-warning"> · {text.otherAttention(other.attention)}</span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="card">
        <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">{text.totalProducts}</div>
        <div className="num mt-2 text-3xl font-semibold">{products.length}</div>
        {incompleteCount > 0 && <div className="mt-1 text-sm text-warning">{text.notFinished(incompleteCount)}</div>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="card">
          <div className="text-sm text-ink-muted">{text.averageUnitCost}</div>
          <div className="num mt-2 text-xl font-semibold">{finished.length ? formatPeso(averageUnitCost) : '—'}</div>
        </div>
        <div className="card">
          <div className="text-sm text-ink-muted">{text.averageMargin}</div>
          <div className={`num mt-2 text-xl font-semibold ${averageMargin >= 0 ? 'text-profit' : 'text-loss'}`}>
            {priced.length ? `${averageMargin >= 0 ? '▲' : '▼'} ${formatPercent(Math.abs(averageMargin), 1)}` : '—'}
          </div>
        </div>
      </div>

      {products.length === 0 && <p className="text-sm text-ink-muted">{text.empty}</p>}

      {attention.length > 0 && (
        <section className="card space-y-3">
          <h2 className="font-semibold">{text.attention.title}</h2>
          <ul className="space-y-2">
            {attention.slice(0, SHOWN_ATTENTION).map((item) => (
              <li key={item.id}>
                <Link
                  to={`/products/${item.id}`}
                  className="flex items-baseline justify-between gap-3 hover:text-accent"
                >
                  <span className="min-w-0 truncate font-medium">{item.name || copy.products.untitled}</span>
                  <span className="shrink-0 text-right text-xs text-warning">
                    {item.attention.map((reason) => text.attention[reason]).join(' · ')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {attention.length > SHOWN_ATTENTION && (
            <Link to="/products" className="block text-sm text-accent">
              {text.attention.more(attention.length - SHOWN_ATTENTION)}
            </Link>
          )}
        </section>
      )}

      {items.length > 0 && (
        <section className="card space-y-3">
          <div>
            <h2 className="font-semibold">{text.items.title}</h2>
            <p className="text-xs text-ink-muted">{text.items.hint}</p>
          </div>
          <ul className="space-y-3">
            {items.slice(0, SHOWN_ITEMS).map((item) => (
              <ItemRow key={item.id} item={item} />
            ))}
          </ul>
          {items.length > SHOWN_ITEMS && (
            <Link to="/products" className="block text-sm text-accent">
              {text.items.seeAll(items.length)}
            </Link>
          )}
        </section>
      )}

      <section className="card space-y-3">
        <h2 className="font-semibold">{text.changes.title}</h2>
        {changes.length === 0 ? (
          <p className="text-sm text-ink-muted">{text.changes.empty}</p>
        ) : (
          <ul className="space-y-3">
            {changes.map((change) => (
              <li key={`${change.kind}-${change.at}-${change.name}`} className="space-y-0.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-sm font-medium">
                    {change.name || copy.products.untitled}
                    {change.kind === 'shared' && <span className="text-ink-muted"> ({text.changes.shared})</span>}
                  </span>
                  <span className="shrink-0 text-xs text-ink-muted">{day(change.at)}</span>
                </div>
                {change.kind === 'shared' ? (
                  <ChangeLine
                    label={`${money(change.price.from)} → ${money(change.price.to)} / ${change.per}`}
                    from={change.price.from}
                    to={change.price.to}
                    kind="cost"
                  />
                ) : (
                  <>
                    {change.price && (
                      <ChangeLine
                        label={`${text.changes.price} ${money(change.price.from)} → ${money(change.price.to)}`}
                        from={change.price.from}
                        to={change.price.to}
                        kind="price"
                      />
                    )}
                    {change.cost && (
                      <ChangeLine
                        label={`${text.changes.cost} ${money(change.cost.from)} → ${money(change.cost.to)}`}
                        from={change.cost.from}
                        to={change.cost.to}
                        kind="cost"
                      />
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        <Link to="/history" className="block text-sm text-accent">
          {text.changes.seeAll}
        </Link>
      </section>

      <section className="card space-y-2">
        <h2 className="font-semibold">{text.snapshot.title}</h2>
        {lastSnapshot ? (
          <>
            <p className="text-sm">{text.snapshot.last(lastSnapshot.name, snapshotWhen)}</p>
            {daysSince > 30 && <p className="text-xs text-warning">{text.snapshot.old}</p>}
            <div className="flex flex-wrap gap-2">
              <Link to={`/history/${lastSnapshot.id}`} className="btn-secondary px-3! py-1.5! text-sm">
                {text.snapshot.compare}
              </Link>
              <Link to="/history" className="btn-ghost text-sm">
                {text.snapshot.save}
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-ink-muted">{text.snapshot.none}</p>
            <Link to="/history" className="btn-secondary px-3! py-1.5! text-sm">
              {text.snapshot.save}
            </Link>
          </>
        )}
      </section>
    </div>
  )
}

function ChangeLine(props: { label: string; from: number; to: number; kind: 'price' | 'cost' }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
      <span className="num text-ink-muted">{props.label}</span>
      <Change from={props.from} to={props.to} kind={props.kind} />
    </div>
  )
}

function ItemRow({ item }: { item: DashboardItem }) {
  const losing = (item.profit ?? 0) < 0
  return (
    <li>
      <Link to={`/products/${item.id}`} className="flex items-baseline justify-between gap-3 hover:text-accent">
        <span className="min-w-0">
          <span className="block truncate font-medium">{item.name || copy.products.untitled}</span>
          <span className="num block text-xs text-ink-muted">
            {item.unitCost !== undefined ? `${text.items.cost} ${money(item.unitCost)}` : ''}
          </span>
        </span>
        {item.unitCost === undefined ? (
          <span className="shrink-0 text-xs text-warning">{text.items.unfinished}</span>
        ) : item.sellingPrice === undefined ? (
          <span className="shrink-0 text-xs text-ink-muted">{text.items.noPrice}</span>
        ) : (
          <span className="shrink-0 text-right">
            <span className="num block font-semibold">{money(item.sellingPrice)}</span>
            <span className={`num block text-xs font-medium ${losing ? 'text-loss' : 'text-profit'}`}>
              {losing ? '▼' : '▲'} {formatSignedPeso(item.profit ?? 0)} ({formatPercent(item.margin ?? 0, 1)})
            </span>
          </span>
        )}
      </Link>
    </li>
  )
}
