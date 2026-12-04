import { useState } from 'react'
import { formatPercent, formatPeso, type PricingStrategy } from '../engine'
import { copy } from '../copy'
import type { ApplyChoices, ApplyPlan } from '../lib/applySimulation'

const text = copy.simulator.apply

const strategyText = (strategy: PricingStrategy) =>
  strategy.type === 'fixedProfit' ? formatPeso(strategy.amount) : formatPercent(strategy.rate, 1)

const signedPercent = (percent: number) => `${percent > 0 ? '▲' : '▼'}${Math.abs(percent)}%`

const perText = (price: number, per: string) => `${formatPeso(Math.round(price))}/${per}`

type ApplyPanelProps = {
  itemName: string
  plan: ApplyPlan
  busy: boolean
  onApply: (choices: ApplyChoices) => void
  onCancel: () => void
}

/**
 * Shows exactly what "Apply to item" would save and lets the owner pick. Nothing is saved
 * until Apply. Changing a shared expense is never on by default, because it also moves other items.
 */
export default function ApplyPanel({ itemName, plan, busy, onApply, onCancel }: ApplyPanelProps) {
  // A suggested price that is LOWER than the one charged now is not applied unless the owner ticks it
  const priceIsLower = plan.newPrice?.from !== undefined && plan.newPrice.to < plan.newPrice.from
  const [price, setPrice] = useState(plan.newPrice !== undefined && !priceIsLower)
  const [target, setTarget] = useState(plan.newStrategy !== undefined)
  const [ownCosts, setOwnCosts] = useState(false)
  const [sharedIds, setSharedIds] = useState<string[]>([])

  const nothingPicked = !price && !target && !ownCosts && sharedIds.length === 0
  const unticked = plan.sharedChanges.filter((change) => !sharedIds.includes(change.sharedId))
  const toggleShared = (id: string) =>
    setSharedIds((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]))

  return (
    <div className="space-y-4 rounded-lg border border-accent p-4">
      <div className="space-y-1">
        <h3 className="font-semibold">{text.title(itemName.trim() || copy.editor.newProductTitle)}</h3>
        <p className="text-sm text-ink-muted">{text.intro}</p>
      </div>

      {plan.newPrice && (
        <Option checked={price} onChange={setPrice} label={text.price(formatPeso(plan.newPrice.to))}>
          {text.priceNow(plan.newPrice.from !== undefined ? formatPeso(plan.newPrice.from) : undefined)}
          {priceIsLower && (
            <>
              <br />
              <span className="text-warning">{text.priceLower}</span>
            </>
          )}
        </Option>
      )}
      {plan.newStrategy && (
        <Option
          checked={target}
          onChange={setTarget}
          label={text.target(
            copy.pricing.strategies[plan.newStrategy.to.type].field,
            strategyText(plan.newStrategy.to),
          )}
        >
          {text.targetNow(strategyText(plan.newStrategy.from))}
        </Option>
      )}
      {plan.ownLines.length > 0 && (
        <Option checked={ownCosts} onChange={setOwnCosts} label={text.ownCosts}>
          {plan.ownLines
            .map((line) => `${line.name.trim() || copy.line.unnamed} ${signedPercent(line.percent)}`)
            .join(' · ')}
          <br />
          {text.ownCostsHint}
        </Option>
      )}

      {plan.sharedChanges.map((change) => (
        <div key={change.sharedId} className="space-y-2 rounded-lg border border-warning p-3">
          <div className="text-sm font-medium">{text.sharedTitle(change.name)}</div>
          <p className="text-sm text-ink-muted">
            {text.sharedChange(perText(change.from.price, change.from.per), perText(change.to.price, change.to.per))}
          </p>
          <p className="text-sm">{text.sharedOthers(change.otherItemNames, change.otherArchivedCount)}</p>
          <p className="text-xs text-ink-muted">{text.sharedPrices}</p>
          <Option
            checked={sharedIds.includes(change.sharedId)}
            onChange={() => toggleShared(change.sharedId)}
            label={text.sharedTick(change.name)}
          />
        </div>
      ))}
      {unticked.length > 0 && <p className="text-xs text-ink-muted">{text.sharedNote}</p>}
      {price && plan.newPrice && unticked.length > 0 && <p className="text-xs text-warning">{text.priceNote}</p>}
      {nothingPicked && <p className="text-xs text-ink-muted">{text.nothing}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-primary"
          disabled={busy || nothingPicked}
          onClick={() => onApply({ price, target, ownCosts, sharedIds })}
        >
          {busy ? text.applying : text.confirm}
        </button>
        <button type="button" className="btn-ghost" disabled={busy} onClick={onCancel}>
          {text.cancel}
        </button>
      </div>
    </div>
  )
}

function Option(props: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  children?: React.ReactNode
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        className="mt-1 h-4 w-4 shrink-0 accent-accent"
        checked={props.checked}
        onChange={(event) => props.onChange(event.target.checked)}
      />
      <span className="min-w-0 text-sm">
        <span className="font-medium">{props.label}</span>
        {props.children && <span className="mt-0.5 block text-xs text-ink-muted">{props.children}</span>}
      </span>
    </label>
  )
}
