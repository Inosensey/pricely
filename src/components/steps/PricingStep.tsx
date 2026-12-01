import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  evaluatePrice,
  formatPercent,
  formatPeso,
  suggestPrice,
  type PriceOptions,
  type PriceResult,
  type PricingStrategy,
  type RoundingRule,
} from '../../engine'
import { copy } from '../../copy'
import { listChannels, saveProductAsTemplate, type Product } from '../../db'
import { findChannel } from '../../lib/channels'
import { formatSignedPeso } from '../../lib/format'
import { computeCostSkippingBrokenLines } from '../../lib/liveCost'
import type { ProductProblem, WizardStep } from '../../lib/productProblems'
import { MoneyField, PercentField, SelectField, TextField } from '../fields'
import PricingHelp from '../PricingHelp'
import SalesPlaceSection from '../SalesPlaceSection'

type PricingStepProps = {
  product: Product
  problems: ProductProblem[]
  onChange: (changes: Partial<Product>) => void
  onGoToStep: (step: WizardStep) => void
}

const text = copy.pricing

/* ---------- strategy cards ---------- */

type StrategyType = PricingStrategy['type']
/** Each card keeps its own number, so all three can be compared side by side. */
type StrategyParams = { markup: number; margin: number; fixedProfit: number }

const STRATEGY_TYPES: StrategyType[] = ['markup', 'margin', 'fixedProfit']

function paramsFromStrategy(strategy: PricingStrategy): StrategyParams {
  const params: StrategyParams = { markup: 0.3, margin: 0.3, fixedProfit: 4000 }
  if (strategy.type === 'fixedProfit') params.fixedProfit = strategy.amount
  else params[strategy.type] = strategy.rate
  return params
}

function strategyFromParams(type: StrategyType, params: StrategyParams): PricingStrategy {
  return type === 'fixedProfit' ? { type, amount: params.fixedProfit } : { type, rate: params[type] }
}

/* ---------- rounding ---------- */

const ROUNDING_CHOICES: { value: string; label: string; rule: RoundingRule | undefined }[] = [
  { value: 'exact', label: text.rounding.choices.exact, rule: undefined },
  { value: 'nearest-100', label: text.rounding.choices.nearest100, rule: { step: 100, direction: 'nearest' } },
  { value: 'nearest-500', label: text.rounding.choices.nearest500, rule: { step: 500, direction: 'nearest' } },
  { value: 'nearest-1000', label: text.rounding.choices.nearest1000, rule: { step: 1000, direction: 'nearest' } },
  { value: 'up-500', label: text.rounding.choices.up500, rule: { step: 500, direction: 'up' } },
  { value: 'up-1000', label: text.rounding.choices.up1000, rule: { step: 1000, direction: 'up' } },
]

const roundingChoiceFor = (rule?: RoundingRule): string => {
  if (!rule) return 'exact'
  const key = `${rule.direction}-${rule.step}`
  return ROUNDING_CHOICES.some((choice) => choice.value === key) ? key : 'exact'
}

/* ---------- the screen ---------- */

export default function PricingStep({ product, problems, onChange, onGoToStep }: PricingStepProps) {
  const [strategyParams, setStrategyParams] = useState<StrategyParams>(() => paramsFromStrategy(product.strategy))
  const [templateName, setTemplateName] = useState(product.name)
  const [templateMessage, setTemplateMessage] = useState<string | null>(null)
  // The saved places you sell at. Updates by itself when one is added, edited or deleted.
  const channels = useLiveQuery(() => listChannels(), [])
  if (!channels) return null // still loading, so prices are never shown without their fees

  const selectedChannel = findChannel(channels, product.channelId)
  const { breakdown } = computeCostSkippingBrokenLines(product.lines, product.yieldUnits)
  const unitCost = breakdown?.unitCost
  const priceOptions: PriceOptions = {
    rounding: product.rounding,
    minPrice: product.minPrice,
    channel: selectedChannel,
  }

  function previewPrice(strategy: PricingStrategy): PriceResult | null {
    if (!unitCost) return null
    try {
      return suggestPrice(unitCost, strategy, priceOptions)
    } catch {
      return null // for example a margin of 100%
    }
  }

  function changeParam(type: StrategyType, value: number | undefined) {
    const updatedParams = { ...strategyParams, [type]: value ?? 0 }
    setStrategyParams(updatedParams)
    // Only the chosen card changes the product. The others are just for comparing.
    if (product.strategy.type === type) onChange({ strategy: strategyFromParams(type, updatedParams) })
  }

  /** Profit margin plus fees at 100% or more leaves nothing to pay for the cost, so no price exists. Say why. */
  function marginTooHighReason(strategyType: StrategyType): string | undefined {
    if (strategyType !== 'margin' || !unitCost) return undefined
    const margin = strategyParams.margin ?? 0
    const feeRate = selectedChannel?.feeRate ?? 0
    if (margin + feeRate < 1) return undefined
    return text.summary.marginTooHigh(
      formatPercent(margin, 1),
      feeRate > 0 ? formatPercent(feeRate, 1) : null,
      selectedChannel?.name,
    )
  }

  const suggestionForChosenStrategy = previewPrice(product.strategy)

  const ownPriceResult = (() => {
    if (!unitCost || product.sellingPrice === undefined) return null
    try {
      return evaluatePrice(unitCost, product.sellingPrice, priceOptions)
    } catch {
      return null
    }
  })()

  async function handleSaveTemplate() {
    const template = await saveProductAsTemplate(product, templateName)
    setTemplateMessage(text.template.saved(template.name))
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">{text.title}</h2>
        <p className="text-sm text-ink-muted">{text.intro}</p>
        <PricingHelp />
      </div>

      {problems.length > 0 && (
        <section className="card space-y-2 border-warning">
          <h3 className="font-semibold text-warning">{text.toFill.title}</h3>
          <p className="text-xs text-ink-muted">{text.toFill.hint}</p>
          <ul className="space-y-1">
            {problems.map((problem, index) => (
              <li key={`${problem.code}-${index}`}>
                <button
                  type="button"
                  className="text-left text-sm text-accent underline underline-offset-2"
                  onClick={() => onGoToStep(problem.step)}
                >
                  {problem.message}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SalesPlaceSection
        channels={channels}
        selectedChannelId={selectedChannel?.id}
        onSelect={(channelId) => onChange({ channelId })}
      />

      {/* Phones only: three small tabs with the suggested prices. Only the chosen way's full card shows below. */}
      <p className="text-xs text-ink-muted md:hidden">{text.strategies.glanceHint}</p>
      <div className="-mt-2 grid grid-cols-3 gap-2 md:hidden" role="group" aria-label={text.strategies.glanceLabel}>
        {STRATEGY_TYPES.map((strategyType) => {
          const isChosen = product.strategy.type === strategyType
          const glancePrice = previewPrice(strategyFromParams(strategyType, strategyParams))
          return (
            <button
              key={strategyType}
              type="button"
              aria-pressed={isChosen}
              onClick={() => onChange({ strategy: strategyFromParams(strategyType, strategyParams) })}
              className={`space-y-1 rounded-xl border p-2 text-left @container ${isChosen ? 'border-accent bg-elevated' : 'border-line bg-card'}`}
            >
              <span className="block whitespace-nowrap text-[clamp(0.6rem,11cqw,0.75rem)] text-ink-muted">
                {text.strategies[strategyType].title}
              </span>
              <span className="num block whitespace-nowrap text-[clamp(0.6rem,12cqw,1rem)] font-semibold">
                {glancePrice ? formatPeso(glancePrice.sellingPrice) : '—'}
              </span>
              <span
                className={`block whitespace-nowrap text-[clamp(0.6rem,10cqw,0.6875rem)] font-medium ${isChosen ? 'text-accent' : 'text-ink-muted'}`}
              >
                {isChosen ? text.strategies.chosen : text.strategies.choose}
              </span>
            </button>
          )
        })}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {STRATEGY_TYPES.map((strategyType) => {
          const card = text.strategies[strategyType]
          const isChosen = product.strategy.type === strategyType
          const preview = previewPrice(strategyFromParams(strategyType, strategyParams))
          return (
            <div
              key={strategyType}
              className={`space-y-3 rounded-xl border p-4 ${isChosen ? 'border-accent bg-elevated' : 'hidden border-line bg-card md:block'}`}
            >
              <button
                type="button"
                aria-pressed={isChosen}
                onClick={() => onChange({ strategy: strategyFromParams(strategyType, strategyParams) })}
                className="block w-full text-left"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{card.title}</span>
                  <span className={`text-xs font-medium ${isChosen ? 'text-accent' : 'text-ink-muted'}`}>
                    {isChosen ? text.strategies.chosen : text.strategies.choose}
                  </span>
                </span>
                <span className="mt-1 block text-xs text-ink-muted">{card.explanation}</span>
              </button>

              {strategyType === 'fixedProfit' ? (
                <MoneyField
                  label={card.field}
                  value={strategyParams.fixedProfit}
                  onValueChange={(value) => changeParam('fixedProfit', value)}
                />
              ) : (
                <PercentField
                  label={card.field}
                  value={strategyParams[strategyType]}
                  onValueChange={(value) => changeParam(strategyType, value)}
                />
              )}

              <PriceSummary
                result={preview}
                priceLabel={text.summary.suggestedPrice}
                channelName={selectedChannel?.name}
                noPriceReason={marginTooHighReason(strategyType)}
              />
            </div>
          )
        })}
      </div>

      <section className="card space-y-3">
        <h3 className="font-semibold">{text.yourPrice.title}</h3>
        <p className="text-xs text-ink-muted">{text.yourPrice.hint}</p>
        <MoneyField
          label={text.yourPrice.label}
          value={product.sellingPrice}
          onValueChange={(sellingPrice) => onChange({ sellingPrice })}
        />
        {suggestionForChosenStrategy && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onChange({ sellingPrice: suggestionForChosenStrategy.sellingPrice })}
          >
            {text.yourPrice.useSuggested(formatPeso(suggestionForChosenStrategy.sellingPrice))}
          </button>
        )}
        {ownPriceResult && (
          <PriceSummary
            result={ownPriceResult}
            priceLabel={text.summary.atYourPrice}
            channelName={selectedChannel?.name}
          />
        )}
        {suggestionForChosenStrategy &&
          product.sellingPrice !== undefined &&
          product.sellingPrice !== suggestionForChosenStrategy.sellingPrice && (
            <p className="text-xs text-ink-muted">
              {text.yourPrice.differs(
                formatPeso(suggestionForChosenStrategy.sellingPrice),
                formatPeso(product.sellingPrice),
              )}
            </p>
          )}
      </section>

      <section className="card space-y-4">
        <h3 className="font-semibold">{text.rounding.title}</h3>
        <SelectField
          label={text.rounding.label}
          value={roundingChoiceFor(product.rounding)}
          options={ROUNDING_CHOICES.map(({ value, label }) => ({ value, label }))}
          onValueChange={(choice) =>
            onChange({ rounding: ROUNDING_CHOICES.find((option) => option.value === choice)?.rule })
          }
          hint={text.rounding.hint}
        />
        <MoneyField
          label={text.rounding.minPriceLabel}
          value={product.minPrice}
          onValueChange={(minPrice) => onChange({ minPrice })}
          hint={text.rounding.minPriceHint}
        />
      </section>

      <section className="card space-y-3">
        <h3 className="font-semibold">{text.template.title}</h3>
        <p className="text-xs text-ink-muted">{text.template.hint}</p>
        <TextField label={text.template.nameLabel} value={templateName} onValueChange={setTemplateName} />
        <button type="button" className="btn-secondary" onClick={handleSaveTemplate}>
          {text.template.save}
        </button>
        {templateMessage && (
          <p className="text-sm text-profit" role="status">
            ✓ {templateMessage}
          </p>
        )}
      </section>
    </div>
  )
}

/** Price, profit and margin for one result. Profit always carries a sign and an arrow, never colour alone. */
function PriceSummary({
  result,
  priceLabel,
  channelName,
  noPriceReason,
}: {
  result: PriceResult | null
  priceLabel: string
  /** Shown instead of the general "fill in the costs" line when we know exactly why there is no price. */
  noPriceReason?: string
  /** Name of the place sold at, shown next to the fees line */
  channelName?: string
}) {
  if (!result) {
    return <p className="border-t border-line pt-3 text-xs text-warning">{noPriceReason ?? text.summary.noPrice}</p>
  }
  const isLoss = result.profitPerUnit < 0
  return (
    <div className="space-y-1 border-t border-line pt-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs text-ink-muted">{priceLabel}</span>
        <span className="num text-xl font-semibold">{formatPeso(result.sellingPrice)}</span>
      </div>
      {result.feesPerUnit > 0 && (
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="text-ink-muted">{text.summary.fees(channelName)}</span>
          <span className="num text-ink-muted">−{formatPeso(result.feesPerUnit)}</span>
        </div>
      )}
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-ink-muted">{text.summary.profitPerUnit}</span>
        <span className={`num font-semibold ${isLoss ? 'text-loss' : 'text-profit'}`}>
          {formatSignedPeso(result.profitPerUnit)}
          <span className="ml-2 text-xs font-medium">
            {isLoss ? '▼' : '▲'} {formatPercent(Math.abs(result.margin), 1)} {text.summary.margin}
          </span>
        </span>
      </div>
      {result.warnings.includes('LOSS') && <p className="text-xs text-warning">{text.summary.belowCost}</p>}
      {result.warnings.includes('BELOW_MINIMUM') && <p className="text-xs text-warning">{text.summary.belowMinimum}</p>}
    </div>
  )
}
