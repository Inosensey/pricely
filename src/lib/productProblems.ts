import { convert, EngineError, exactPrice, type CostLine } from '../engine'
import type { Product } from '../db'
import { copy } from '../copy'

/**
 * "Incomplete" is NOT saved anywhere. Each time we need it, we look at the saved
 * product and list what is still missing. A saved flag could go stale (you fix
 * the missing field but the badge stays), while a freshly checked list is always right.
 */

export type ProductProblemCode =
  | 'MISSING_NAME'
  | 'INVALID_YIELD'
  | 'NO_COST_LINES'
  | 'LINE_NEEDS_NAME'
  | 'LINE_NEEDS_AMOUNT'
  | 'LINE_NEEDS_QUANTITY'
  | 'LINE_NEEDS_UNIT'
  | 'LINE_UNITS_CANNOT_CONVERT'
  | 'LINE_NEEDS_GRAMS_PER_CUP'
  | 'PRICING_INVALID'

export type WizardStep = 'details' | 'costs' | 'pricing'

export type ProductProblem = {
  code: ProductProblemCode
  /** A sentence the owner can read as is. */
  message: string
  /** Which step of the form fixes it, so the UI can link there. */
  step: WizardStep
  lineId?: string
}

/** What is still missing on ONE cost line. */
export function getLineProblems(line: CostLine): ProductProblem[] {
  const problems: ProductProblem[] = []
  const lineLabel = line.name.trim() ? `“${line.name.trim()}”` : copy.problems.unnamedLine
  const addProblem = (code: ProductProblemCode, message: string) =>
    problems.push({ code, message, step: 'costs', lineId: line.id })

  if (!line.name.trim()) {
    addProblem('LINE_NEEDS_NAME', copy.problems.lineNeedsName)
  }

  if (line.calc.kind === 'flat') {
    if (line.calc.amount <= 0) {
      addProblem('LINE_NEEDS_AMOUNT', copy.problems.lineNeedsAmount(lineLabel))
    }
    return problems
  }

  const pricedCalc = line.calc
  if (pricedCalc.pricePaid <= 0) {
    addProblem('LINE_NEEDS_AMOUNT', copy.problems.needsPricePaid(lineLabel))
  }
  if (pricedCalc.purchaseQty <= 0) {
    addProblem('LINE_NEEDS_QUANTITY', copy.problems.needsAmountBought(lineLabel))
  }
  if (pricedCalc.usedQty <= 0) {
    addProblem('LINE_NEEDS_QUANTITY', copy.problems.needsAmountUsed(lineLabel))
  }

  if (!pricedCalc.purchaseUnit.trim() || !pricedCalc.usedUnit.trim()) {
    addProblem('LINE_NEEDS_UNIT', copy.problems.needsUnits(lineLabel))
  } else {
    try {
      convert(1, pricedCalc.usedUnit, pricedCalc.purchaseUnit, pricedCalc.gramsPerCup)
    } catch (error) {
      if (error instanceof EngineError && error.code === 'MISSING_DENSITY') {
        addProblem('LINE_NEEDS_GRAMS_PER_CUP', copy.problems.needsGramsPerCup(lineLabel))
      } else {
        addProblem(
          'LINE_UNITS_CANNOT_CONVERT',
          copy.problems.cannotConvert(lineLabel, pricedCalc.usedUnit, pricedCalc.purchaseUnit),
        )
      }
    }
  }

  return problems
}

/** Everything still missing on a product. An empty list means it is complete. */
export function getProductProblems(product: Product): ProductProblem[] {
  const problems: ProductProblem[] = []

  if (!product.name.trim()) {
    problems.push({ code: 'MISSING_NAME', message: copy.problems.needsName, step: 'details' })
  }
  if (!(product.yieldUnits > 0)) {
    problems.push({
      code: 'INVALID_YIELD',
      message: copy.problems.needsYield,
      step: 'details',
    })
  }
  if (product.lines.length === 0) {
    problems.push({ code: 'NO_COST_LINES', message: copy.problems.noLines, step: 'costs' })
  }
  for (const line of product.lines) {
    problems.push(...getLineProblems(line))
  }

  try {
    exactPrice(1, product.strategy) // only to check the strategy's numbers are allowed
  } catch (error) {
    if (error instanceof EngineError) {
      problems.push({ code: 'PRICING_INVALID', message: error.message, step: 'pricing' })
    } else {
      throw error
    }
  }

  return problems
}

export const isProductIncomplete = (product: Product): boolean => getProductProblems(product).length > 0
