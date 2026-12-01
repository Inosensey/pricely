import { toDecimal, EngineError, type DecimalNumber, type DecimalInput } from './money'

/**
 * Units are plain strings, so a laundry shop can use 'kwh' or 'load' without
 * any code change. Only the units listed below can be converted into each other.
 * If the "bought in" unit and the "used" unit are identical, any string works.
 */
export type Unit = string

type UnitFamily = 'weight' | 'volume' | 'count'

// amountInBaseUnit = how many base units (g / ml / pc) are in one of this unit.
// Cup is the 240 ml metric-ish cup, tbsp 15 ml, tsp 5 ml.
const KNOWN_UNITS: Record<string, { family: UnitFamily; amountInBaseUnit: number }> = {
  g: { family: 'weight', amountInBaseUnit: 1 },
  kg: { family: 'weight', amountInBaseUnit: 1000 },
  ml: { family: 'volume', amountInBaseUnit: 1 },
  l: { family: 'volume', amountInBaseUnit: 1000 },
  tsp: { family: 'volume', amountInBaseUnit: 5 },
  tbsp: { family: 'volume', amountInBaseUnit: 15 },
  cup: { family: 'volume', amountInBaseUnit: 240 },
  pc: { family: 'count', amountInBaseUnit: 1 },
}

const ML_PER_CUP = 240

/** Unit names the app knows how to convert. Used for suggestions in the unit fields. */
export const KNOWN_UNIT_NAMES = Object.keys(KNOWN_UNITS)

/**
 * True when going from one unit to the other crosses weight and volume
 * (like a cup of flour -> grams). Only then must the owner tell us how much one cup weighs.
 */
export function needsGramsPerCup(fromUnit: Unit, toUnit: Unit): boolean {
  const from = KNOWN_UNITS[fromUnit]
  const to = KNOWN_UNITS[toUnit]
  if (!from || !to) return false
  const isWeightOrVolume = (family: UnitFamily) => family === 'weight' || family === 'volume'
  return from.family !== to.family && isWeightOrVolume(from.family) && isWeightOrVolume(to.family)
}

/**
 * Convert a quantity between units.
 *
 * - Same unit: returned as is (works for any string, e.g. 'kwh').
 * - Same family (g -> kg, tbsp -> cup): automatic.
 * - weight <-> volume (cup of flour -> grams): needs `gramsPerCup`, because
 *   a cup of flour and a cup of sugar weigh different amounts.
 */
export function convert(
  quantity: DecimalInput,
  fromUnit: Unit,
  toUnit: Unit,
  gramsPerCup?: number,
): DecimalNumber {
  const quantityDecimal = toDecimal(quantity)
  if (fromUnit === toUnit) return quantityDecimal

  const from = KNOWN_UNITS[fromUnit]
  const to = KNOWN_UNITS[toUnit]
  if (!from || !to) {
    throw new EngineError('INVALID_UNIT', `Cannot convert "${fromUnit}" to "${toUnit}".`)
  }

  // Everything is first turned into the family's base unit (g, ml or pc)
  const quantityInBaseUnits = quantityDecimal.times(from.amountInBaseUnit)

  if (from.family === to.family) return quantityInBaseUnits.div(to.amountInBaseUnit)

  const crossesWeightAndVolume =
    (from.family === 'weight' && to.family === 'volume') ||
    (from.family === 'volume' && to.family === 'weight')

  if (!crossesWeightAndVolume) {
    throw new EngineError('INVALID_UNIT', `Cannot convert "${fromUnit}" to "${toUnit}".`)
  }
  if (!gramsPerCup || gramsPerCup <= 0) {
    throw new EngineError(
      'MISSING_DENSITY',
      `Converting "${fromUnit}" to "${toUnit}" needs the weight of one cup of this item.`,
    )
  }

  const gramsPerMl = toDecimal(gramsPerCup).div(ML_PER_CUP)
  return from.family === 'volume'
    ? quantityInBaseUnits.times(gramsPerMl).div(to.amountInBaseUnit) // ml -> g -> target weight unit
    : quantityInBaseUnits.div(gramsPerMl).div(to.amountInBaseUnit) //  g -> ml -> target volume unit
}
