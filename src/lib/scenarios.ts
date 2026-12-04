import { formatPercent, formatPeso, type PricingStrategy } from '../engine'
import type { NewScenario, Product, Scenario } from '../db'
import { changeToPercent, NO_CHANGE, type CostChange, type SimulationInputs } from './runSimulation'

const hasChange = (change: CostChange) => changeToPercent(change) !== 0

/** What gets saved: only what was typed (never results), so it can be run on later costs. */
export function scenarioFromInputs(name: string, product: Product, inputs: SimulationInputs): NewScenario {
  const lines: Scenario['lines'] = {}
  for (const [lineId, change] of Object.entries(inputs.lines)) {
    if (hasChange(change)) lines[lineId] = change
  }
  const strategy = inputs.simulatedStrategy
  return {
    productId: product.id,
    name,
    allCosts: hasChange(inputs.allCosts) ? inputs.allCosts : NO_CHANGE,
    lines,
    target: strategy
      ? { type: strategy.type, value: strategy.type === 'fixedProfit' ? strategy.amount : strategy.rate }
      : undefined,
  }
}

export type LoadedScenario = {
  allCosts: CostChange
  lines: Record<string, CostChange>
  /** The profit number to put in the box, if it still fits the item's pricing style. */
  targetValue?: number
  /** Changes for expenses that no longer exist on the item. */
  skippedLines: number
  /** The item uses a different pricing style now, so the saved profit number was left out. */
  targetSkipped: boolean
}

/** Puts a saved scenario back on an item as it is NOW. Lines that were deleted since are skipped. */
export function loadScenario(scenario: Scenario, product: Product): LoadedScenario {
  const lineIds = new Set(product.lines.map((line) => line.id))
  const lines: Record<string, CostChange> = {}
  let skippedLines = 0
  for (const [lineId, change] of Object.entries(scenario.lines)) {
    if (lineIds.has(lineId)) lines[lineId] = change
    else skippedLines += 1
  }
  const targetFits = scenario.target?.type === product.strategy.type
  return {
    allCosts: scenario.allCosts,
    lines,
    targetValue: targetFits ? scenario.target?.value : undefined,
    skippedLines,
    targetSkipped: scenario.target !== undefined && !targetFits,
  }
}

const changeText = (change: CostChange) =>
  `${change.direction === 'up' ? '▲' : '▼'}${changeToPercent(change) < 0 ? -changeToPercent(change) : changeToPercent(change)}%`

/** A short summary like "All costs ▲10% · Flour ▲20% · Profit 35%". */
export function describeScenario(
  scenario: Scenario,
  lineNames: Map<string, string>,
  labels: { allCosts: string; profit: string; unknownLine: string },
): string {
  const parts: string[] = []
  if (hasChange(scenario.allCosts)) parts.push(`${labels.allCosts} ${changeText(scenario.allCosts)}`)
  for (const [lineId, change] of Object.entries(scenario.lines)) {
    parts.push(`${lineNames.get(lineId) ?? labels.unknownLine} ${changeText(change)}`)
  }
  if (scenario.target) {
    const value =
      scenario.target.type === 'fixedProfit'
        ? formatPeso(scenario.target.value)
        : formatPercent(scenario.target.value, 1)
    parts.push(`${labels.profit} ${value}`)
  }
  return parts.join(' · ')
}

export type { PricingStrategy }
