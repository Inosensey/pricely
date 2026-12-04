import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { formatPeso, formatPercent } from '../engine'
import { copy } from '../copy'
import { listChannels, listProducts } from '../db'
import { findChannel } from '../lib/channels'
import { getProductProblems } from '../lib/productProblems'
import { withSharedCosts } from '../lib/sharedCosts'
import { summarizeProduct } from '../lib/summarize'
import { useSharedContext } from '../lib/useSharedContext'

const text = copy.dashboard

export default function Dashboard() {
  // useLiveQuery re-runs whenever the database changes, so this page
  // updates by itself after you add, edit or archive a product.
  const products = useLiveQuery(() => listProducts(), [])
  const channels = useLiveQuery(() => listChannels(), [])
  const sharedContext = useSharedContext()

  if (!products || !channels || !sharedContext) return null // still loading the first time

  // Unfinished products would skew the averages, so only finished ones are counted
  // Lines from the Shared list are swapped for their current values first
  const countedProducts = products.map((product) => withSharedCosts(product, sharedContext))
  const completeProducts = countedProducts.filter((product) => getProductProblems(product).length === 0)
  const incompleteCount = countedProducts.length - completeProducts.length
  // Prices include the fees of the place each product is sold
  const summaries = completeProducts
    .map((product) => summarizeProduct(product, findChannel(channels, product.channelId)))
    .filter((summary) => summary !== null)
  const summarizedCount = summaries.length

  const averageUnitCost = summarizedCount
    ? Math.round(summaries.reduce((total, summary) => total + summary.price.unitCost, 0) / summarizedCount)
    : 0
  const averageMargin = summarizedCount
    ? summaries.reduce((total, summary) => total + summary.price.margin, 0) / summarizedCount
    : 0

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{text.title}</h1>

      <div className="card">
        <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">{text.totalProducts}</div>
        <div className="num mt-2 text-3xl font-semibold">{products.length}</div>
        {incompleteCount > 0 && <div className="mt-1 text-sm text-warning">{text.notFinished(incompleteCount)}</div>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="card">
          <div className="text-sm text-ink-muted">{text.averageUnitCost}</div>
          <div className="num mt-2 text-xl font-semibold">{summarizedCount ? formatPeso(averageUnitCost) : '—'}</div>
        </div>
        <div className="card">
          <div className="text-sm text-ink-muted">{text.averageMargin}</div>
          <div className={`num mt-2 text-xl font-semibold ${averageMargin >= 0 ? 'text-profit' : 'text-loss'}`}>
            {summarizedCount ? `${averageMargin >= 0 ? '▲' : '▼'} ${formatPercent(Math.abs(averageMargin), 1)}` : '—'}
          </div>
        </div>
      </div>

      {products.length === 0 && <p className="text-sm text-ink-muted">{text.empty}</p>}

      <Link to="/history" className="card block text-accent hover:border-accent">
        {copy.history.title} →<span className="mt-1 block text-sm text-ink-muted">{copy.history.intro}</span>
      </Link>
    </div>
  )
}
