import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { lineBatchCost, needsGramsPerCup, toDecimal, type CostGroup, type CostLine, type PricedCalc } from '../engine'
import type { SharedExpense } from '../db'
import { copy } from '../copy'
import { groupOf } from '../lib/costGroups'
import { defaultCalcFor } from '../lib/presets'
import { unlinkLine } from '../lib/sharedCosts'
import { formatDecimalPeso } from '../lib/format'
import type { ProductProblem } from '../lib/productProblems'
import { ChoiceButtons, MoneyField, QuantityField, TextField } from './fields'

type LineEditorProps = {
  line: CostLine
  /** The same line with the Shared list's current values swapped in. What the numbers use. */
  resolvedLine: CostLine
  /** The Shared item this line follows, if any. */
  sharedItem?: SharedExpense
  /** The Shared item's price in words, like "₱1,000.00 for 10 kg". Shown inside the open line. */
  sharedSummary?: string
  /** Set while the line is open and its group was just changed. It moves there when closed. */
  movesToGroup?: CostGroup
  /** Needed to show the batch cost of "each unit" lines. */
  yieldUnits: number
  isOpen: boolean
  problems: ProductProblem[]
  onToggle: () => void
  onChange: (updatedLine: CostLine) => void
  onRemove: () => void
}

/** How long a line takes to slide shut. Keep in step with `duration-200` below. */
const CLOSE_ANIMATION_MS = 220

export const UNIT_SUGGESTIONS_ID = 'unit-suggestions'

/** One cost line: a closed summary row that opens into a small form. */
export default function LineEditor({
  line,
  resolvedLine,
  sharedItem,
  sharedSummary,
  movesToGroup,
  yieldUnits,
  isOpen,
  problems,
  onToggle,
  onChange,
  onRemove,
}: LineEditorProps) {
  const text = copy.line
  const cardRef = useRef<HTMLDivElement>(null)

  // Two steps so both directions can animate: mount first and expand on the next frame when opening,
  // collapse first and unmount when the animation is done when closing.
  const [isMounted, setIsMounted] = useState(isOpen)
  const [isExpanded, setIsExpanded] = useState(isOpen)
  useEffect(() => {
    if (isOpen) {
      setIsMounted(true)
      const frame = requestAnimationFrame(() => requestAnimationFrame(() => setIsExpanded(true)))
      return () => cancelAnimationFrame(frame)
    }
    setIsExpanded(false)
    const timer = setTimeout(() => setIsMounted(false), CLOSE_ANIMATION_MS)
    return () => clearTimeout(timer)
  }, [isOpen])

  // When a line opens, bring it to the top of the screen so its form isn't hidden
  // behind the bottom bar. If another line was open, it is still shrinking, which moves
  // this card, so wait until that animation is done before scrolling.
  useEffect(() => {
    if (!isOpen) return
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(() => {
      cardRef.current?.scrollIntoView({
        block: 'start',
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      })
    }, CLOSE_ANIMATION_MS + 30)
    return () => clearTimeout(timer)
  }, [isOpen])

  const batchCostText = (() => {
    try {
      return formatDecimalPeso(lineBatchCost(resolvedLine, yieldUnits > 0 ? yieldUnits : 1))
    } catch {
      return '—'
    }
  })()

  const isLinkedSupply = sharedItem?.kind === 'supply' && line.calc.kind === 'priced'
  const isLinkedBill = sharedItem?.kind === 'bill' && line.calc.kind === 'flat'
  const isLinked = isLinkedSupply || isLinkedBill

  const linkedNote = (() => {
    if (!sharedItem) return ''
    if (sharedItem.kind === 'supply') return text.shared.supplyNote
    if (resolvedLine.calc.kind !== 'flat') return ''
    const amount = formatDecimalPeso(toDecimal(resolvedLine.calc.amount))
    return sharedItem.rule === 'perBatch' ? text.shared.billPerBatch(amount) : text.shared.billPerUnit(amount)
  })()

  // Done sits at the bottom of the form, which collapses away under the finger.
  // Glide back up to the row while it closes, so it reads as one smooth motion.
  function closeFromBottom() {
    onToggle()
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    cardRef.current?.scrollIntoView({ block: 'start', behavior: prefersReducedMotion ? 'auto' : 'smooth' })
  }

  function confirmAndRemove() {
    const lineLabel = line.name.trim() || text.thisLine
    if (window.confirm(text.removeConfirm(lineLabel))) onRemove()
  }

  return (
    <div
      ref={cardRef}
      id={`line-${line.id}`}
      className={`scroll-mt-4 overflow-hidden rounded-xl border bg-card ${problems.length > 0 ? 'border-warning' : 'border-line'}`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 p-4 text-left"
      >
        <span className="min-w-0">
          <span className="block truncate font-semibold">{line.name.trim() || text.unnamed}</span>
          <span className="flex items-center gap-2 text-xs text-ink-muted">
            {line.basis === 'perBatch' ? text.wholeBatchShort : text.eachUnitShort}
            {isLinked && (
              <span className="rounded border border-line px-1.5 py-0.5 text-[11px] leading-none">
                {text.shared.tag}
              </span>
            )}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-3">
          {problems.length > 0 && (
            <span className="text-warning" aria-label={text.needsAttention}>
              ⚠
            </span>
          )}
          <span className="num font-medium">{batchCostText}</span>
          <span className="text-sm font-medium text-accent">{isOpen ? text.close : text.open}</span>
        </span>
      </button>

      {/* Stays mounted while it animates, so closing glides instead of snapping. */}
      {isMounted && (
        <div
          className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${
            isExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          }`}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="space-y-4 border-t border-line p-4">
              {problems.length > 0 && (
                <ul className="space-y-1 text-xs text-warning">
                  {problems.map((problem, index) => (
                    <li key={`${problem.code}-${index}`}>⚠ {problem.message}</li>
                  ))}
                </ul>
              )}

              <TextField
                label={text.name.label}
                value={line.name}
                onValueChange={(name) => onChange({ ...line, name })}
                placeholder={text.name.placeholder}
              />

              {isLinked && sharedItem && (
                <div className="space-y-2 rounded-lg bg-elevated p-3">
                  <p className="text-sm font-medium">{text.shared.badge(sharedItem.name)}</p>
                  {sharedSummary && <p className="num text-sm">{sharedSummary}</p>}
                  <p className="text-xs text-ink-muted">{linkedNote}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-accent">
                    <Link to="/shared">{text.shared.edit}</Link>
                    <button type="button" onClick={() => onChange(unlinkLine(resolvedLine))}>
                      {text.shared.unlink}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <ChoiceButtons
                  label={text.belongsTo.label}
                  value={groupOf(line)}
                  options={[
                    { value: 'direct', label: text.belongsTo.direct },
                    { value: 'indirect', label: text.belongsTo.indirect },
                  ]}
                  onValueChange={(group) => onChange({ ...line, group })}
                  hint={
                    movesToGroup
                      ? text.belongsTo.movesNote(copy.costs.groups[movesToGroup].title)
                      : groupOf(line) === 'direct'
                        ? text.belongsTo.directHint
                        : text.belongsTo.indirectHint
                  }
                />
                {/* A shared bill decides this itself: per batch, or per unit when spread over the month */}
                {!isLinkedBill && (
                  <ChoiceButtons
                    label={text.appliesTo.label}
                    value={line.basis}
                    options={[
                      { value: 'perBatch', label: text.appliesTo.wholeBatch },
                      { value: 'perUnit', label: text.appliesTo.eachUnit },
                    ]}
                    onValueChange={(basis) => onChange({ ...line, basis })}
                    hint={line.basis === 'perBatch' ? text.appliesTo.wholeBatchHint : text.appliesTo.eachUnitHint}
                  />
                )}
              </div>

              {!isLinked && (
                <ChoiceButtons
                  label={text.howToEnter.label}
                  value={line.calc.kind}
                  options={[
                    { value: 'flat', label: text.howToEnter.exact },
                    { value: 'priced', label: text.howToEnter.partOfPurchase },
                  ]}
                  onValueChange={(kind) => {
                    if (kind !== line.calc.kind) onChange({ ...line, calc: defaultCalcFor(kind) })
                  }}
                  hint={line.calc.kind === 'flat' ? text.howToEnter.exactHint : text.howToEnter.partOfPurchaseHint}
                />
              )}

              {isLinkedBill ? null : line.calc.kind === 'flat' ? (
                <MoneyField
                  label={text.amount.label}
                  value={line.calc.amount}
                  onValueChange={(amount) =>
                    onChange({
                      ...line,
                      calc: { kind: 'flat', amount: amount ?? 0 },
                    })
                  }
                />
              ) : (
                <PricedFields
                  basis={line.basis}
                  calc={isLinkedSupply && resolvedLine.calc.kind === 'priced' ? resolvedLine.calc : line.calc}
                  hidePurchase={isLinkedSupply}
                  onChange={(calc) => onChange({ ...line, calc })}
                />
              )}

              {!isLinkedBill && (
                <QuantityField
                  label={text.waste.label}
                  suffix="%"
                  value={line.wastePercent}
                  onValueChange={(wastePercent) => onChange({ ...line, wastePercent })}
                  hint={text.waste.hint}
                />
              )}

              <div className="flex items-center justify-between gap-3">
                <button type="button" className="btn-ghost text-loss" onClick={confirmAndRemove}>
                  {text.remove}
                </button>
                <button type="button" className="btn-secondary" onClick={closeFromBottom}>
                  {text.done}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function PricedFields({
  basis,
  calc,
  hidePurchase,
  onChange,
}: {
  basis: CostLine['basis']
  calc: PricedCalc
  /** True for a shared supply: its price is edited on the Shared page, not here. */
  hidePurchase?: boolean
  onChange: (updatedCalc: PricedCalc) => void
}) {
  const text = copy.line.purchase
  const update = (changes: Partial<PricedCalc>) => onChange({ ...calc, ...changes })
  const asksForCupWeight = needsGramsPerCup(calc.usedUnit, calc.purchaseUnit)

  return (
    <div className="space-y-4">
      {!hidePurchase && (
        <>
          {/* Closed by default, so it only takes space for people who want it */}
          <details className="rounded-lg bg-elevated p-3 text-xs text-ink-muted">
            <summary className="cursor-pointer font-medium text-accent">{text.exampleTitle}</summary>
            <p className="mt-2">{text.example}</p>
          </details>

          <MoneyField
            label={text.pricePaid}
            value={calc.pricePaid}
            onValueChange={(pricePaid) => update({ pricePaid: pricePaid ?? 0 })}
          />
          <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-end gap-3">
            <QuantityField
              label={text.amountBought}
              value={calc.purchaseQty}
              onValueChange={(purchaseQty) => update({ purchaseQty: purchaseQty ?? 0 })}
            />
            <TextField
              label={text.boughtIn}
              value={calc.purchaseUnit}
              onValueChange={(purchaseUnit) => update({ purchaseUnit: purchaseUnit.trim().toLowerCase() })}
              suggestionsId={UNIT_SUGGESTIONS_ID}
              placeholder={text.boughtInPlaceholder}
            />
          </div>
        </>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-end gap-3">
        <QuantityField
          label={basis === 'perBatch' ? text.usedWholeBatch : text.usedEachUnit}
          value={calc.usedQty}
          onValueChange={(usedQty) => update({ usedQty: usedQty ?? 0 })}
        />
        <TextField
          label={text.usedIn}
          value={calc.usedUnit}
          onValueChange={(usedUnit) => update({ usedUnit: usedUnit.trim().toLowerCase() })}
          suggestionsId={UNIT_SUGGESTIONS_ID}
          placeholder={text.usedInPlaceholder}
        />
      </div>
      {asksForCupWeight && (
        <QuantityField
          label={text.gramsPerCup.label}
          suffix="g"
          value={calc.gramsPerCup}
          onValueChange={(gramsPerCup) => update({ gramsPerCup })}
          hint={text.gramsPerCup.hint}
        />
      )}
    </div>
  )
}
