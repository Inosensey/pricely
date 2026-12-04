import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { formatPercent, formatPeso, type DecimalNumber, type PriceResult, type PricingStrategy } from '../engine'
import { copy } from '../copy'
import {
  createScenario,
  deleteScenario,
  listScenarios,
  type Product,
  type SavedChannel,
  type Scenario,
  type SharedExpense,
} from '../db'
import { applySimulation, buildApplyPlan, type ApplyChoices } from '../lib/applySimulation'
import { describeScenario, loadScenario, scenarioFromInputs } from '../lib/scenarios'
import { formatDecimalPeso, formatSignedPeso } from '../lib/format'
import { NO_CHANGE, runSimulation, type CostChange } from '../lib/runSimulation'
import ApplyPanel from './ApplyPanel'
import { MoneyField, PercentField } from './fields'

const text = copy.simulator

/** The one number a strategy is built on: the rate for markup and margin, the peso amount for fixed profit. */
function strategyValue(strategy: PricingStrategy): number {
  return strategy.type === 'fixedProfit' ? strategy.amount : strategy.rate
}

function strategyWithValue(strategy: PricingStrategy, value: number): PricingStrategy {
  return strategy.type === 'fixedProfit' ? { type: 'fixedProfit', amount: value } : { type: strategy.type, rate: value }
}

const formatStrategyValue = (strategy: PricingStrategy): string =>
  strategy.type === 'fixedProfit' ? formatPeso(strategy.amount) : formatPercent(strategy.rate, 1)

/** "+₱30.00": profit with its sign */
const formatProfit = (price: PriceResult): string => formatSignedPeso(price.profitPerUnit)

/** "(23.1%)": the margin that profit works out to. Shown smaller, next to the profit. */
const formatMargin = (price: PriceResult): string => `(${formatPercent(price.margin, 1)})`

type SimulatorPanelProps = {
  product: Product
  channel: SavedChannel | undefined
  /** For "Apply to item": the shared list and every item (to show who else a shared change affects). */
  shared: SharedExpense[]
  activeProducts: Product[]
  archivedProducts: Product[]
}

/**
 * Everything typed here lives only in this component's memory.
 * It is never written to the database, so no saved product can change.
 */
export default function SimulatorPanel({
  product,
  channel,
  shared,
  activeProducts,
  archivedProducts,
}: SimulatorPanelProps) {
  const [allCosts, setAllCosts] = useState<CostChange>(NO_CHANGE)
  const [lineChanges, setLineChanges] = useState<Record<string, CostChange>>({})
  const savedTargetValue = strategyValue(product.strategy)
  // null = not touched, so the box follows the item's saved number (which changes after "Apply")
  const [typedTarget, setTypedTarget] = useState<number | undefined | null>(null)
  const targetValue = typedTarget === null ? savedTargetValue : typedTarget
  const setTargetValue = setTypedTarget

  // Only counts as a change when the number is different from the saved one
  const simulatedStrategy =
    targetValue !== undefined && targetValue !== savedTargetValue
      ? strategyWithValue(product.strategy, targetValue)
      : undefined

  const inputs = { allCosts, lines: lineChanges, simulatedStrategy }
  const view = runSimulation(product, channel, inputs)

  const scenarios = useLiveQuery(() => listScenarios(product.id), [product.id])
  const [scenarioName, setScenarioName] = useState('')
  const [isApplyOpen, setIsApplyOpen] = useState(false)
  const [isApplying, setIsApplying] = useState(false)
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; body: string } | null>(null)

  function startOver() {
    setAllCosts(NO_CHANGE)
    setLineChanges({})
    setTypedTarget(null)
    setIsApplyOpen(false)
    setNote(null)
  }

  async function saveScenario() {
    await createScenario(scenarioFromInputs(scenarioName, product, inputs))
    setScenarioName('')
    setNote({ kind: 'ok', body: text.scenarios.saved })
  }

  function loadSaved(scenario: Scenario) {
    const loaded = loadScenario(scenario, product)
    setAllCosts(loaded.allCosts)
    setLineChanges(loaded.lines)
    setTypedTarget(loaded.targetValue ?? null)
    setIsApplyOpen(false)
    const extras = [
      loaded.skippedLines > 0 ? text.scenarios.skippedLines(loaded.skippedLines) : '',
      loaded.targetSkipped ? text.scenarios.targetSkipped : '',
    ].filter(Boolean)
    setNote({ kind: 'ok', body: [text.scenarios.loaded(scenario.name), ...extras].join(' ') })
  }

  async function apply(plan: Parameters<typeof applySimulation>[1], choices: ApplyChoices) {
    setIsApplying(true)
    try {
      await applySimulation(product.id, plan, inputs, choices)
      // The saved numbers just changed, so the what-if starts from them again
      setAllCosts(NO_CHANGE)
      setLineChanges({})
      setTypedTarget(null)
      setIsApplyOpen(false)
      setNote({ kind: 'ok', body: text.apply.done(product.name.trim() || copy.editor.newProductTitle) })
    } catch {
      setNote({ kind: 'error', body: text.apply.failed })
    } finally {
      setIsApplying(false)
    }
  }

  if (!view) return <p className="card text-sm text-warning">{text.cannotCalculate}</p>

  const { current, simulated } = view.result
  const currentLineCosts = new Map(current.cost.lines.map((line) => [line.id, line.batchCost]))
  const simulatedLineCosts = new Map(simulated.cost.lines.map((line) => [line.id, line.batchCost]))
  const strategyCard = copy.pricing.strategies[product.strategy.type]

  const lineNames = new Map(product.lines.map((line) => [line.id, line.name.trim() || copy.line.unnamed]))
  const plan = isApplyOpen
    ? buildApplyPlan({
        product,
        inputs,
        simulatedPrice: simulated.price.sellingPrice,
        shared,
        activeProducts,
        archivedProducts,
      })
    : undefined

  return (
    <div className="space-y-5">
      {scenarios && scenarios.length > 0 && (
        <section className="card space-y-3">
          <div>
            <h2 className="font-semibold">{text.scenarios.title}</h2>
            <p className="text-xs text-ink-muted">{text.scenarios.intro}</p>
          </div>
          <ul className="space-y-3">
            {scenarios.map((scenario) => (
              <li key={scenario.id} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-medium">{scenario.name}</div>
                  <div className="text-xs text-ink-muted">{describeScenario(scenario, lineNames, text.scenarios)}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn-secondary !px-3 !py-1.5 text-sm"
                    onClick={() => loadSaved(scenario)}
                  >
                    {text.scenarios.load}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost text-loss"
                    onClick={() => {
                      if (window.confirm(text.scenarios.deleteConfirm(scenario.name))) void deleteScenario(scenario.id)
                    }}
                  >
                    {text.scenarios.delete}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card space-y-3">
        <div>
          <h2 className="font-semibold">{text.costsTitle}</h2>
          <p className="text-xs text-ink-muted">{text.batchNote(product.yieldUnits)}</p>
          <p className="text-xs text-ink-muted">{text.costsHint}</p>
        </div>

        <CostChangeRow label={text.allCosts} change={allCosts} onChange={setAllCosts} />
        {product.lines.map((line) => (
          <CostChangeRow
            key={line.id}
            label={line.name.trim() || copy.line.unnamed}
            costNow={currentLineCosts.get(line.id)}
            costIfChanged={simulatedLineCosts.get(line.id)}
            change={lineChanges[line.id] ?? NO_CHANGE}
            onChange={(change) => setLineChanges((previous) => ({ ...previous, [line.id]: change }))}
          />
        ))}
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">{text.targetTitle}</h2>
        {product.strategy.type === 'fixedProfit' ? (
          <MoneyField
            label={strategyCard.field}
            value={targetValue}
            onValueChange={setTargetValue}
            hint={text.targetSaved(formatStrategyValue(product.strategy))}
          />
        ) : (
          <PercentField
            label={strategyCard.field}
            value={targetValue}
            onValueChange={setTargetValue}
            hint={text.targetSaved(formatStrategyValue(product.strategy))}
          />
        )}
      </section>

      <section className="card space-y-4" aria-live="polite">
        <h2 className="font-semibold">{text.resultsTitle}</h2>
        {!view.hasChanges ? (
          <p className="text-sm text-ink-muted">{text.noChanges}</p>
        ) : (
          <>
            <Metric
              label={text.metrics.costPerUnit}
              now={formatPeso(current.price.unitCost)}
              ifChanged={formatPeso(simulated.price.unitCost)}
              change={simulated.price.unitCost - current.price.unitCost}
              tone="neutral"
            />
            <Metric
              label={text.metrics.suggestedPrice}
              now={formatPeso(current.price.sellingPrice)}
              ifChanged={formatPeso(simulated.price.sellingPrice)}
              change={simulated.price.sellingPrice - current.price.sellingPrice}
              tone="neutral"
            />
            <Metric
              label={text.metrics.profit}
              now={formatProfit(current.price)}
              nowNote={formatMargin(current.price)}
              ifChanged={formatProfit(simulated.price)}
              ifChangedNote={formatMargin(simulated.price)}
              change={simulated.price.profitPerUnit - current.price.profitPerUnit}
              tone="profit"
            />
            {view.keepPrice ? (
              <div className="space-y-2">
                <Metric
                  label={text.metrics.keepPrice(formatPeso(view.keepPrice.now.sellingPrice))}
                  now={formatProfit(view.keepPrice.now)}
                  nowNote={formatMargin(view.keepPrice.now)}
                  ifChanged={formatProfit(view.keepPrice.ifChanged)}
                  ifChangedNote={formatMargin(view.keepPrice.ifChanged)}
                  change={view.keepPrice.ifChanged.profitPerUnit - view.keepPrice.now.profitPerUnit}
                  tone="profit"
                />
                {view.keepPrice.ifChanged.profitPerUnit < 0 && (
                  <p className="text-xs text-warning">{text.metrics.keepPriceLoss}</p>
                )}
              </div>
            ) : (
              <p className="border-t border-line pt-3 text-xs text-ink-muted">{text.metrics.noSavedPrice}</p>
            )}
          </>
        )}
      </section>

      {view.hasChanges && (
        <section className="card space-y-4">
          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault()
              void saveScenario()
            }}
          >
            <div className="flex gap-2">
              <input
                className="block min-w-0 flex-1 rounded-lg border border-line bg-elevated px-3 py-2 text-ink outline-none focus:border-accent"
                value={scenarioName}
                onChange={(event) => setScenarioName(event.target.value)}
                placeholder={text.scenarios.namePlaceholder}
                aria-label={text.scenarios.nameLabel}
              />
              <button type="submit" className="btn-secondary">
                {text.scenarios.save}
              </button>
            </div>
          </form>
          {isApplyOpen && plan ? (
            <ApplyPanel
              itemName={product.name}
              plan={plan}
              busy={isApplying}
              onApply={(choices) => void apply(plan, choices)}
              onCancel={() => setIsApplyOpen(false)}
            />
          ) : (
            <button type="button" className="btn-primary" onClick={() => setIsApplyOpen(true)}>
              {text.apply.button}
            </button>
          )}
        </section>
      )}

      {note && (
        <p className={`text-sm ${note.kind === 'ok' ? 'text-profit' : 'text-loss'}`} role="status">
          {note.kind === 'ok' ? '✓ ' : '✕ '}
          {note.body}
        </p>
      )}

      <button type="button" className="btn-secondary" onClick={startOver}>
        {text.startOver}
      </button>
    </div>
  )
}

type CostChangeRowProps = {
  label: string
  change: CostChange
  onChange: (updatedChange: CostChange) => void
  /** Cost of this line for the whole batch, now and after the change. Missing for the "All costs" row. */
  costNow?: DecimalNumber
  costIfChanged?: DecimalNumber
}

/** One row: the cost's name, an Up/Down choice, and a percent box. */
function CostChangeRow({ label, change, onChange, costNow, costIfChanged }: CostChangeRowProps) {
  // Compare the costs themselves, not just this row's own box, so a change made
  // in the "All costs" row also shows up on every line.
  const showsNewCost = costNow !== undefined && costIfChanged !== undefined && !costIfChanged.eq(costNow)

  return (
    <div className="space-y-2 rounded-lg border border-line p-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate font-medium">{label}</span>
        {costNow && (
          <span className="num shrink-0 text-sm">
            <span className="text-ink-muted">{formatDecimalPeso(costNow)}</span>
            {showsNewCost && costIfChanged && (
              <>
                <span className="mx-1 text-ink-muted" aria-hidden>
                  →
                </span>
                <span className="font-semibold">{formatDecimalPeso(costIfChanged)}</span>
              </>
            )}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div role="group" aria-label={`${label}: ${text.directionLabel}`} className="flex gap-1">
          {(['up', 'down'] as const).map((direction) => {
            const isActive = change.direction === direction
            return (
              <button
                key={direction}
                type="button"
                aria-pressed={isActive}
                onClick={() => onChange({ ...change, direction })}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  isActive ? 'border-accent bg-elevated text-accent' : 'border-line text-ink-muted hover:text-ink'
                }`}
              >
                {direction === 'up' ? text.up : text.down}
              </button>
            )
          })}
        </div>

        <div className="relative w-28">
          <input
            inputMode="decimal"
            aria-label={`${label}: ${text.percentLabel}`}
            value={change.percentText}
            placeholder="0"
            onChange={(event) => {
              const typedText = event.target.value
              // digits and one dot only, so there is nothing to explain or reject
              if (/^\d*\.?\d*$/.test(typedText)) onChange({ ...change, percentText: typedText })
            }}
            className="num w-full rounded-lg border border-line bg-elevated px-3 py-2 pr-8 text-right outline-none focus:border-accent"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted">%</span>
        </div>
      </div>
    </div>
  )
}

type MetricProps = {
  label: string
  now: string
  ifChanged: string
  /** Small text after each number, like the margin next to a profit. Keeps the big number on one line. */
  nowNote?: string
  ifChangedNote?: string
  /** What-if minus now, in centavos */
  change: number
  /** "profit" colours the change green or red. Always with an arrow and a sign, never colour alone. */
  tone: 'neutral' | 'profit'
}

function Metric({ label, now, ifChanged, nowNote, ifChangedNote, change, tone }: MetricProps) {
  const arrow = change > 0 ? '▲' : change < 0 ? '▼' : '—'
  const changeText = change === 0 ? text.noChange : `${arrow} ${formatSignedPeso(change)}`
  const changeColor = tone === 'profit' && change !== 0 ? (change > 0 ? 'text-profit' : 'text-loss') : 'text-ink-muted'

  return (
    <div className="space-y-1 border-t border-line pt-3 first:border-t-0 first:pt-0">
      <div className="text-xs text-ink-muted">{label}</div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="num flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="whitespace-nowrap">
            <span className="sr-only">{text.now} </span>
            <span className="text-ink-muted">{now}</span>
            {nowNote && <span className="ml-1 text-xs text-ink-muted">{nowNote}</span>}
          </span>
          <span className="text-ink-muted" aria-hidden>
            →
          </span>
          <span className="whitespace-nowrap">
            <span className="sr-only">{text.ifChanged} </span>
            <span className="text-lg font-semibold">{ifChanged}</span>
            {ifChangedNote && <span className="ml-1 text-xs text-ink-muted">{ifChangedNote}</span>}
          </span>
        </div>
        <div className={`num text-sm font-medium ${changeColor}`}>{changeText}</div>
      </div>
    </div>
  )
}
