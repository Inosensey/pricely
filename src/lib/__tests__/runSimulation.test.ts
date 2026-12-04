import { describe, expect, it } from 'vitest'
import type { Product, SavedChannel } from '../../db'
import { NO_CHANGE, changeToPercent, runSimulation, type CostChange } from '../runSimulation'

// Flour ₱80 + labor ₱20 = ₱100 per unit. Markup 30% suggests ₱130. The owner charges ₱150.
const product: Product = {
  id: 'p1',
  businessId: 'b1',
  name: 'Test product',
  costingMethod: 'production',
  status: 'active',
  lines: [
    { id: 'flour', name: 'Flour', category: 'material', basis: 'perBatch', calc: { kind: 'flat', amount: 8000 } },
    { id: 'labor', name: 'Labor', category: 'labor', basis: 'perBatch', calc: { kind: 'flat', amount: 2000 } },
  ],
  yieldUnits: 1,
  strategy: { type: 'markup', rate: 0.3 },
  sellingPrice: 15000,
  createdAt: 0,
  updatedAt: 0,
}

const up = (percentText: string): CostChange => ({ direction: 'up', percentText })
const down = (percentText: string): CostChange => ({ direction: 'down', percentText })
const noChanges = { allCosts: NO_CHANGE, lines: {} }

describe('changeToPercent', () => {
  it('turns typed text into a signed percent', () => {
    expect(changeToPercent(up('10'))).toBe(10)
    expect(changeToPercent(down('10'))).toBe(-10)
    expect(changeToPercent(up('2.5'))).toBe(2.5)
  })

  it('treats empty, half-typed and zero as "no change"', () => {
    expect(changeToPercent(NO_CHANGE)).toBe(0)
    expect(changeToPercent(up('.'))).toBe(0)
    expect(changeToPercent(down('0'))).toBe(0)
  })

  it('never lets a cost fall by more than 100%', () => {
    expect(changeToPercent(down('250'))).toBe(-100)
  })
})

describe('runSimulation', () => {
  it('with nothing changed: same numbers, and says there are no changes', () => {
    const view = runSimulation(product, undefined, noChanges)
    expect(view?.hasChanges).toBe(false)
    expect(view?.result.diff).toEqual({ unitCost: 0, sellingPrice: 0, profitPerUnit: 0 })
  })

  it('flour +10%: cost ₱108, suggested price ₱140.40', () => {
    const view = runSimulation(product, undefined, { allCosts: NO_CHANGE, lines: { flour: up('10') } })
    expect(view?.hasChanges).toBe(true)
    expect(view?.result.current.price.sellingPrice).toBe(13000)
    expect(view?.result.simulated.cost.unitCost.toNumber()).toBe(10800)
    expect(view?.result.simulated.price.sellingPrice).toBe(14040)
  })

  it('shows what happens if the owner keeps charging the saved price', () => {
    const view = runSimulation(product, undefined, { allCosts: NO_CHANGE, lines: { flour: up('10') } })
    expect(view?.keepPrice?.now.profitPerUnit).toBe(5000) // 150 - 100
    expect(view?.keepPrice?.ifChanged.profitPerUnit).toBe(4200) // 150 - 108
  })

  it('has no keep-price result when no price was saved', () => {
    const withoutPrice = { ...product, sellingPrice: undefined }
    expect(runSimulation(withoutPrice, undefined, noChanges)?.keepPrice).toBeUndefined()
  })

  it('"all costs" and a single line stack: +10% on everything, then flour +10% more', () => {
    const view = runSimulation(product, undefined, { allCosts: up('10'), lines: { flour: up('10') } })
    // flour 80 x 1.1 x 1.1 = 96.80, labor 20 x 1.1 = 22.00
    expect(view?.result.simulated.cost.unitCost.toNumber()).toBe(11880)
  })

  it('costs can go down too', () => {
    const view = runSimulation(product, undefined, { allCosts: down('50'), lines: {} })
    expect(view?.result.simulated.cost.unitCost.toNumber()).toBe(5000)
  })

  it('can test a different profit target at the same time', () => {
    const view = runSimulation(product, undefined, {
      ...noChanges,
      simulatedStrategy: { type: 'markup', rate: 0.5 },
    })
    expect(view?.hasChanges).toBe(true)
    expect(view?.result.simulated.price.sellingPrice).toBe(15000) // 100 x 1.5
  })

  it('includes the fees of the place sold at', () => {
    const shopee: SavedChannel = { id: 's', businessId: 'b1', name: 'Shopee', feeRate: 0.12, fixedFee: 0 }
    const view = runSimulation(product, shopee, noChanges)
    expect(view?.result.current.price.sellingPrice).toBe(14773)
  })

  it('does not modify the product it was given', () => {
    const before = JSON.stringify(product)
    runSimulation(product, undefined, { allCosts: up('50'), lines: { flour: up('20') } })
    expect(JSON.stringify(product)).toBe(before)
  })
})
