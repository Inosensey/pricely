import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router'
import { formatPeso, formatPercent } from '../engine'
import { archiveProduct, deleteProduct, listChannels, listProducts, restoreProduct, type Product } from '../db'
import { copy } from '../copy'
import { findChannel } from '../lib/channels'
import { formatDecimalPeso, formatSignedPeso } from '../lib/format'
import { getProductProblems } from '../lib/productProblems'
import { withSharedCosts } from '../lib/sharedCosts'
import { summarizeProduct } from '../lib/summarize'
import { useSharedContext } from '../lib/useSharedContext'

const text = copy.products

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams()
  const showArchived = searchParams.get('view') === 'archived'
  const [justArchived, setJustArchived] = useState<{ id: string; name: string } | null>(null)
  const activeProducts = useLiveQuery(() => listProducts(), [])
  const archivedProducts = useLiveQuery(() => listProducts(true), [])
  const channels = useLiveQuery(() => listChannels(), [])
  const sharedContext = useSharedContext()
  if (!activeProducts || !archivedProducts || !channels || !sharedContext) return null
  const products = showArchived ? archivedProducts : activeProducts

  function showView(archived: boolean) {
    setJustArchived(null)
    setSearchParams(archived ? { view: 'archived' } : {}, { replace: true })
  }

  async function archive(product: Product) {
    await archiveProduct(product.id)
    setJustArchived({ id: product.id, name: product.name.trim() || text.untitled })
  }

  async function deleteForever(product: Product) {
    if (window.confirm(text.deleteConfirm(product.name.trim() || text.untitled))) await deleteProduct(product.id)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{text.title}</h1>
        <div className="flex items-center gap-2">
          <Link to="/history" className="btn-secondary">
            {copy.history.title}
          </Link>
          <Link to="/products/new" className="btn-primary">
            {text.newProduct}
          </Link>
        </div>
      </div>

      <div role="group" aria-label={text.view.label} className="flex gap-2">
        {([false, true] as const).map((archived) => {
          const isActive = showArchived === archived
          const count = archived ? archivedProducts.length : activeProducts.length
          return (
            <button
              key={String(archived)}
              type="button"
              aria-pressed={isActive}
              onClick={() => showView(archived)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                isActive ? 'border-accent bg-elevated text-accent' : 'border-line text-ink-muted hover:text-ink'
              }`}
            >
              {archived ? text.view.archived : text.view.active} ({count})
            </button>
          )
        })}
      </div>

      {justArchived && !showArchived && (
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-ink-muted" role="status">
          {text.archivedDone(justArchived.name)}
          <button
            type="button"
            className="font-semibold text-accent hover:text-accent-hover"
            onClick={async () => {
              await restoreProduct(justArchived.id)
              setJustArchived(null)
            }}
          >
            {text.undo}
          </button>
        </p>
      )}

      {showArchived && products.length > 0 && <p className="text-xs text-ink-muted">{text.archivedNote}</p>}

      {products.length === 0 && (
        <p className="text-sm text-ink-muted">{showArchived ? text.emptyArchived : text.empty}</p>
      )}

      {products.map((product) => {
        // Worked out fresh every time, never saved (see productProblems.ts)
        const countedProduct = withSharedCosts(product, sharedContext)
        const problems = getProductProblems(countedProduct)
        const channel = findChannel(channels, product.channelId)
        const summary = problems.length === 0 ? summarizeProduct(countedProduct, channel) : null
        const unitsText =
          product.costingMethod === 'production'
            ? copy.editor.unitsPill.make(product.yieldUnits)
            : copy.editor.unitsPill.buy(product.yieldUnits)

        return (
          <div key={product.id} className="card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate font-semibold">{product.name.trim() || text.untitled}</div>
                <div className="text-xs text-ink-muted">
                  {unitsText}
                  {channel ? ` · ${channel.name}` : ''}
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                {showArchived ? (
                  <>
                    <button className="btn-secondary" onClick={() => restoreProduct(product.id)}>
                      {text.restore}
                    </button>
                    <button className="btn-ghost text-loss" onClick={() => deleteForever(product)}>
                      {text.deleteForever}
                    </button>
                  </>
                ) : (
                  <>
                    <Link to={`/products/${product.id}`} className="btn-secondary">
                      {text.edit}
                    </Link>
                    <button className="btn-ghost" onClick={() => archive(product)}>
                      {text.archive}
                    </button>
                  </>
                )}
              </div>
            </div>

            {problems.length > 0 ? (
              <div className="mt-4 space-y-1 border-t border-line pt-3 text-sm">
                <p className="font-medium text-warning">{text.incomplete}</p>
                <p className="text-ink-muted">
                  {problems[0].message}
                  {problems.length > 1 ? text.andMore(problems.length - 1) : ''}
                </p>
              </div>
            ) : summary ? (
              <>
                <dl className="mt-4 space-y-2 border-t border-line pt-3 text-sm">
                  <Row label={text.rows.costPerUnit} value={formatPeso(summary.price.unitCost)} />
                  <Row
                    label={text.rows.yourPrice}
                    value={product.sellingPrice !== undefined ? formatPeso(product.sellingPrice) : text.rows.notSet}
                    bold={product.sellingPrice !== undefined}
                  />
                  <Row label={text.rows.suggestedPrice} value={formatPeso(summary.price.sellingPrice)} />
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-muted">{text.rows.profitPerUnit}</dt>
                    <dd
                      className={`num font-semibold ${summary.price.profitPerUnit >= 0 ? 'text-profit' : 'text-loss'}`}
                    >
                      {formatSignedPeso(summary.price.profitPerUnit)}
                      <span className="ml-2 text-xs font-medium">
                        {summary.price.profitPerUnit >= 0 ? '▲' : '▼'}{' '}
                        {formatPercent(Math.abs(summary.price.margin), 1)} {text.rows.margin}
                      </span>
                    </dd>
                  </div>
                </dl>
                <dl className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
                  <p className="text-xs font-medium text-ink-muted">{text.batch.title(product.yieldUnits)}</p>
                  <Row label={text.batch.totalCost} value={formatDecimalPeso(summary.cost.totalBatchCost)} />
                  <Row
                    label={text.batch.totalSales}
                    value={formatPeso(summary.price.sellingPrice * product.yieldUnits)}
                  />
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-muted">{text.batch.totalProfit}</dt>
                    <dd
                      className={`num font-semibold ${summary.price.profitPerUnit >= 0 ? 'text-profit' : 'text-loss'}`}
                    >
                      {formatSignedPeso(summary.price.profitPerUnit * product.yieldUnits)}
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="mt-3 text-sm text-warning">{text.cannotCalculate}</p>
            )}
          </div>
        )
      })}
    </div>
  )
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-ink-muted">{label}</dt>
      <dd className={`num ${bold ? 'font-semibold' : ''}`}>{value}</dd>
    </div>
  )
}
