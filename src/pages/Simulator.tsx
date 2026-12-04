import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { copy } from '../copy'
import { listChannels, listProducts } from '../db'
import { findChannel } from '../lib/channels'
import { getProductProblems } from '../lib/productProblems'
import { withSharedCosts } from '../lib/sharedCosts'
import { useSharedContext } from '../lib/useSharedContext'
import { SelectField } from '../components/fields'
import SimulatorPanel from '../components/SimulatorPanel'

const text = copy.simulator

export default function Simulator() {
  const products = useLiveQuery(() => listProducts(), [])
  const archivedProducts = useLiveQuery(() => listProducts(true), [])
  const channels = useLiveQuery(() => listChannels(), [])
  const sharedContext = useSharedContext()
  const [pickedProductId, setPickedProductId] = useState<string>()

  if (!products || !archivedProducts || !channels || !sharedContext) return null // still loading

  // Unfinished products can't be calculated, so they can't be simulated either
  // Shared lines carry their current values here, so the what-if starts from today's real numbers
  const finishedProducts = products
    .map((product) => withSharedCosts(product, sharedContext))
    .filter((product) => getProductProblems(product).length === 0)
  const product = finishedProducts.find((candidate) => candidate.id === pickedProductId) ?? finishedProducts[0]

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{text.title}</h1>
        <p className="mt-1 text-sm text-ink-muted">{text.intro}</p>
      </div>

      {products.length === 0 && (
        <div className="card space-y-3">
          <p className="text-sm text-ink-muted">{text.noProducts}</p>
          <Link to="/products/new" className="btn-primary">
            {text.addProduct}
          </Link>
        </div>
      )}

      {products.length > 0 && !product && (
        <div className="card space-y-3">
          <p className="text-sm text-ink-muted">{text.noFinishedProducts}</p>
          <Link to="/products" className="btn-secondary">
            {text.openProducts}
          </Link>
        </div>
      )}

      {product && (
        <>
          <SelectField
            label={text.pickProduct}
            value={product.id}
            options={finishedProducts.map((candidate) => ({
              value: candidate.id,
              label: candidate.name.trim() || copy.editor.newProductTitle,
            }))}
            onValueChange={setPickedProductId}
          />
          {/* key: switching product starts a fresh simulation, so old changes never carry over */}
          <SimulatorPanel
            key={product.id}
            product={product}
            channel={findChannel(channels, product.channelId)}
            shared={sharedContext.shared}
            activeProducts={products}
            archivedProducts={archivedProducts}
          />
        </>
      )}
    </div>
  )
}
