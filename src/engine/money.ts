import Decimal from 'decimal.js'

/**
 * Money is stored as WHOLE CENTAVOS (integers): ₱142.86 -> 14286.
 * Integers never drift, so they are safe to store in IndexedDB.
 */
export type Centavos = number

/**
 * A private Decimal class with our own settings, so we never touch
 * the global Decimal config. Use `toDecimal(...)` for ALL math in the engine.
 * Always rounds half-up (the usual "round 0.5 up" rule) unless told otherwise.
 */
export const DecimalClass = Decimal.clone({
  precision: 40,
  rounding: Decimal.ROUND_HALF_UP,
})
export const toDecimal = (value: DecimalInput) => new DecimalClass(value)
export type DecimalNumber = Decimal
/** Anything Decimal accepts as input: number, string, or another Decimal. */
export type DecimalInput = Decimal.Value

export class EngineError extends Error {
  constructor(
    public code:
      | 'INVALID_YIELD'
      | 'INVALID_AMOUNT'
      | 'INVALID_RATE'
      | 'INVALID_UNIT'
      | 'MISSING_DENSITY',
    message: string,
  ) {
    super(message)
    this.name = 'EngineError'
  }
}

/** What the user types ("142.86") -> integer centavos (14286). Use at the input boundary. */
export function pesosToCentavos(pesos: DecimalInput): Centavos {
  return toCentavos(toDecimal(pesos).times(100))
}

/** Integer centavos -> pesos as a number. For display math only, never for storage. */
export function centavosToPesos(centavos: Centavos): number {
  return toDecimal(centavos).div(100).toNumber()
}

/** Round a (possibly fractional) centavo amount to a whole centavo. Use at the output boundary. */
export function toCentavos(value: DecimalInput): Centavos {
  return toDecimal(value).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber()
}

/** 14286 -> "₱142.86". Display only. */
export function formatPeso(centavos: Centavos, locale = 'en-PH', currency = 'PHP'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(centavosToPesos(centavos))
}

/** 0.3103 -> "31.03%". Display only. */
export function formatPercent(ratio: number, digits = 2): string {
  return `${toDecimal(ratio).times(100).toFixed(digits)}%`
}
