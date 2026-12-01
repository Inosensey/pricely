import { formatPeso, toCentavos, type DecimalNumber } from '../engine'

/** Shows a full-precision engine amount (in centavos) as pesos, rounded for display only. */
export const formatDecimalPeso = (amountInCentavos: DecimalNumber): string => formatPeso(toCentavos(amountInCentavos))

/** "+₱59.50" or "−₱12.00". The sign is always shown, so colour is never the only clue. */
export function formatSignedPeso(centavos: number): string {
  return `${centavos >= 0 ? '+' : '−'}${formatPeso(Math.abs(centavos))}`
}
