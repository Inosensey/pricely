import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { KNOWN_UNIT_NAMES, formatPeso, type CostGroup, type CostLine } from '../../engine'
import type { Product, SharedExpense } from '../../db'
import { copy } from '../../copy'
import { COST_GROUPS, groupBatchTotal, groupOf } from '../../lib/costGroups'
import { formatDecimalPeso } from '../../lib/format'
import { EXTRA_UNIT_SUGGESTIONS } from '../../lib/presets'
import type { ProductProblem } from '../../lib/productProblems'
import { billAmountPerUnit } from '../../lib/sharedCosts'
import LineEditor, { UNIT_SUGGESTIONS_ID } from '../LineEditor'

type CostsStepProps = {
  product: Product
  /** The same lines with the Shared list's current values swapped in (what the numbers use). */
  resolvedLines: CostLine[]
  sharedExpenses: SharedExpense[]
  unitsPerMonth?: number
  problems: ProductProblem[]
  openLineId: string | null
  onOpenLineChange: (lineId: string | null) => void
  onLinesChange: (lines: CostLine[]) => void
  /** Adds a new expense to the chosen group and opens it. */
  onAddLine: (group: CostGroup) => void
  onAddFromShared: (item: SharedExpense) => void
}

/** Supplies go with "goes into the product", bills with "running the business". */
const sharedKindFor = (group: CostGroup): SharedExpense['kind'] => (group === 'direct' ? 'supply' : 'bill')

export default function CostsStep({
  product,
  resolvedLines,
  sharedExpenses,
  unitsPerMonth,
  problems,
  openLineId,
  onOpenLineChange,
  onLinesChange,
  onAddLine,
  onAddFromShared,
}: CostsStepProps) {
  const text = copy.costs
  const [pickerGroup, setPickerGroup] = useState<CostGroup | null>(null)

  // While a line is open it stays in the section it was opened in, even if its group is changed.
  // It moves to the new section once it is closed, so nothing jumps around while someone types.
  const [shownGroup, setShownGroup] = useState<{ lineId: string; group: CostGroup } | null>(null)
  useEffect(() => {
    const openLine = product.lines.find((line) => line.id === openLineId)
    setShownGroup((current) => {
      if (!openLine) return null
      if (current?.lineId === openLine.id) return current
      return { lineId: openLine.id, group: groupOf(openLine) }
    })
    // Only when a different line opens or the open one closes. Group changes must not re-pin it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openLineId])

  const groupToShow = (line: CostLine): CostGroup =>
    shownGroup?.lineId === line.id && openLineId === line.id ? shownGroup.group : groupOf(line)

  function replaceLine(updatedLine: CostLine) {
    onLinesChange(product.lines.map((line) => (line.id === updatedLine.id ? updatedLine : line)))
  }

  function removeLine(lineId: string) {
    onLinesChange(product.lines.filter((line) => line.id !== lineId))
    if (openLineId === lineId) onOpenLineChange(null)
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">{text.title}</h2>
        <p className="text-sm text-ink-muted">{text.intro}</p>
        <p className="mt-1 text-xs text-ink-muted">{text.explanation}</p>
      </div>

      {/* Suggestions for the unit boxes while typing */}
      <datalist id={UNIT_SUGGESTIONS_ID}>
        {[...KNOWN_UNIT_NAMES, ...EXTRA_UNIT_SUGGESTIONS].map((unit) => (
          <option key={unit} value={unit} />
        ))}
      </datalist>

      {COST_GROUPS.map((group) => {
        const groupLines = product.lines.filter((line) => groupToShow(line) === group)
        const groupText = text.groups[group]
        const pickable = sharedExpenses.filter((item) => item.kind === sharedKindFor(group))

        return (
          <section key={group} className="space-y-3" aria-labelledby={`group-${group}`}>
            <div className="flex items-baseline justify-between gap-3">
              <div className="min-w-0">
                <h3 id={`group-${group}`} className="font-semibold">
                  {groupText.title}
                </h3>
                <p className="text-xs text-ink-muted">{groupText.hint}</p>
              </div>
              {groupLines.length > 0 && (
                <span className="num shrink-0 text-sm text-ink-muted">
                  {formatDecimalPeso(groupBatchTotal(resolvedLines, product.yieldUnits, group))}
                </span>
              )}
            </div>

            {groupLines.length === 0 && <p className="card text-sm text-ink-muted">{groupText.empty}</p>}

            <div className="space-y-3">
              {groupLines.map((line) => {
                const actualGroup = groupOf(line)
                const linkedItem = line.sharedId ? sharedExpenses.find((item) => item.id === line.sharedId) : undefined
                return (
                  <LineEditor
                    key={line.id}
                    line={line}
                    resolvedLine={resolvedLines.find((resolved) => resolved.id === line.id) ?? line}
                    sharedItem={linkedItem}
                    sharedSummary={linkedItem ? sharedItemSummary(linkedItem, unitsPerMonth) : undefined}
                    movesToGroup={actualGroup !== group ? actualGroup : undefined}
                    yieldUnits={product.yieldUnits}
                    isOpen={openLineId === line.id}
                    problems={problems.filter((problem) => problem.lineId === line.id)}
                    onToggle={() => onOpenLineChange(openLineId === line.id ? null : line.id)}
                    onChange={replaceLine}
                    onRemove={() => removeLine(line.id)}
                  />
                )
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-secondary" onClick={() => onAddLine(group)}>
                {text.addExpense}
              </button>
              <button
                type="button"
                className="btn-secondary"
                aria-expanded={pickerGroup === group}
                onClick={() => setPickerGroup(pickerGroup === group ? null : group)}
              >
                {text.fromShared.button}
              </button>
            </div>

            {pickerGroup === group && (
              <div className="card space-y-2">
                <p className="text-sm font-medium">{text.fromShared.title}</p>
                {pickable.length === 0 ? (
                  <p className="text-sm text-ink-muted">
                    {group === 'direct' ? text.fromShared.emptySupplies : text.fromShared.emptyBills}{' '}
                    <Link to="/shared" className="font-medium text-accent">
                      {text.fromShared.open}
                    </Link>
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {pickable.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="flex w-full items-baseline justify-between gap-3 rounded-lg border border-line px-3 py-2 text-left hover:border-accent"
                          onClick={() => {
                            onAddFromShared(item)
                            setPickerGroup(null)
                          }}
                        >
                          <span className="min-w-0 truncate font-medium">{item.name}</span>
                          <span className="num shrink-0 text-xs text-ink-muted">
                            {sharedItemSummary(item, unitsPerMonth)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <button type="button" className="btn-ghost" onClick={() => setPickerGroup(null)}>
                  {text.fromShared.cancel}
                </button>
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}

/** "₱500.00 for 10 kg", "₱10,000.00 a month, ₱25.00 per unit", "₱300.00 per batch" */
export function sharedItemSummary(item: SharedExpense, unitsPerMonth: number | undefined): string {
  const shared = copy.shared
  if (item.kind === 'supply') {
    return shared.supplies.summary(formatPeso(item.pricePaid), item.purchaseQty, item.purchaseUnit)
  }
  if (item.rule === 'perBatch') return shared.bills.perBatchSummary(formatPeso(item.amount))
  if (!unitsPerMonth) return shared.bills.spreadNoUnits(formatPeso(item.amount))
  return shared.bills.spreadSummary(formatPeso(item.amount), formatPeso(billAmountPerUnit(item, unitsPerMonth)))
}
