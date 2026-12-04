import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  createProduct,
  createScenario,
  createSharedExpense,
  db,
  deleteProduct,
  exportBackup,
  getProduct,
  importBackup,
  listItemHistory,
  listProducts,
  listScenarios,
  listSharedExpenses,
  listSharedHistory,
  type Product,
} from '../../db'
import { applySimulation, buildApplyPlan } from '../applySimulation'
import { NO_CHANGE, type SimulationInputs } from '../runSimulation'
import { describeScenario, loadScenario, scenarioFromInputs } from '../scenarios'

beforeEach(async () => {
  await Promise.all(
    [
      db.businesses,
      db.products,
      db.channels,
      db.settings,
      db.templates,
      db.sharedExpenses,
      db.itemHistory,
      db.sharedHistory,
      db.snapshots,
      db.scenarios,
    ].map((table) => table.clear()),
  )
})

const up = (percentText: string) => ({ direction: 'up' as const, percentText })

async function setup() {
  const flour = await createSharedExpense({
    kind: 'supply',
    name: 'Flour',
    pricePaid: 50000,
    purchaseQty: 10,
    purchaseUnit: 'kg',
  })
  const lines = (box: string) => [
    {
      id: `flour-${box}`,
      name: 'Flour',
      category: 'material',
      basis: 'perBatch' as const,
      sharedId: flour.id,
      calc: {
        kind: 'priced' as const,
        pricePaid: 50000,
        purchaseQty: 10,
        purchaseUnit: 'kg',
        usedQty: 1,
        usedUnit: 'kg',
      },
    },
    {
      id: `box-${box}`,
      name: 'Box',
      category: 'packaging',
      basis: 'perUnit' as const,
      calc: { kind: 'flat' as const, amount: 1000 },
    },
  ]
  const make = (name: string) =>
    createProduct({
      name,
      costingMethod: 'production',
      yieldUnits: 2,
      lines: lines(name),
      strategy: { type: 'markup', rate: 0.3 },
      sellingPrice: 10000,
    })
  const cake = await make('Cake')
  const brownies = await make('Brownies')
  return { flour, cake, brownies }
}

const planFor = async (product: Product, inputs: SimulationInputs, simulatedPrice = 12000) =>
  buildApplyPlan({
    product,
    inputs,
    simulatedPrice,
    shared: await listSharedExpenses(),
    activeProducts: await listProducts(),
    archivedProducts: await listProducts(true),
  })

describe('buildApplyPlan', () => {
  it('splits changes into the item’s own expenses and shared ones, and lists who else uses a shared one', async () => {
    const { cake } = await setup()
    const plan = await planFor(cake, { allCosts: NO_CHANGE, lines: { 'flour-Cake': up('20'), 'box-Cake': up('10') } })
    expect(plan.ownLines).toEqual([{ id: 'box-Cake', name: 'Box', percent: 10 }])
    expect(plan.sharedChanges).toHaveLength(1)
    expect(plan.sharedChanges[0]).toMatchObject({
      name: 'Flour',
      percent: 20,
      otherItemNames: ['Brownies'],
      otherArchivedCount: 0,
    })
    expect(plan.sharedChanges[0].from).toEqual({ price: 5000, per: 'kg' })
    expect(plan.sharedChanges[0].to).toEqual({ price: 6000, per: 'kg' })
    expect(plan.newPrice).toEqual({ from: 10000, to: 12000 })
  })

  it('stacks “all costs” with a single change, and offers nothing when nothing changed', async () => {
    const { cake } = await setup()
    const plan = await planFor(cake, { allCosts: up('10'), lines: { 'box-Cake': up('10') } }, 10000)
    expect(plan.sharedChanges[0].percent).toBe(10)
    expect(plan.ownLines[0].percent).toBe(21) // 1.10 x 1.10
    expect(plan.newPrice).toBeUndefined() // the suggested price equals the saved one
    const none = await planFor(cake, { allCosts: NO_CHANGE, lines: {} }, 10000)
    expect(none).toEqual({ ownLines: [], sharedChanges: [] })
  })
})

describe('applySimulation', () => {
  const inputs: SimulationInputs = { allCosts: NO_CHANGE, lines: { 'flour-Cake': up('20'), 'box-Cake': up('10') } }

  it('changes only the price and profit target when only those are ticked', async () => {
    const { cake, flour } = await setup()
    const withTarget = { ...inputs, simulatedStrategy: { type: 'markup' as const, rate: 0.4 } }
    const plan = await planFor(cake, withTarget)
    await applySimulation(cake.id, plan, withTarget, { price: true, target: true, ownCosts: false, sharedIds: [] })
    const saved = await getProduct(cake.id)
    expect(saved?.sellingPrice).toBe(12000)
    expect(saved?.strategy).toEqual({ type: 'markup', rate: 0.4 })
    expect(saved?.lines.find((line) => line.id === 'box-Cake')?.calc).toMatchObject({ amount: 1000 })
    expect((await listSharedExpenses())[0].id).toBe(flour.id)
    expect((await listSharedExpenses())[0]).toMatchObject({ pricePaid: 50000 })
  })

  it('writes the new costs into the item’s own expenses, never into shared ones', async () => {
    const { cake } = await setup()
    const plan = await planFor(cake, inputs)
    await applySimulation(cake.id, plan, inputs, { price: false, target: false, ownCosts: true, sharedIds: [] })
    const saved = await getProduct(cake.id)
    expect(saved?.lines.find((line) => line.id === 'box-Cake')?.calc).toMatchObject({ amount: 1100 })
    expect(saved?.sellingPrice).toBe(10000)
    expect((await listSharedExpenses())[0]).toMatchObject({ pricePaid: 50000 })
  })

  it('updates a shared expense only when ticked, and every item that uses it gets a history entry', async () => {
    const { cake, brownies } = await setup()
    const plan = await planFor(cake, inputs)
    await applySimulation(cake.id, plan, inputs, {
      price: false,
      target: false,
      ownCosts: false,
      sharedIds: [plan.sharedChanges[0].sharedId],
    })
    expect((await listSharedExpenses())[0]).toMatchObject({ pricePaid: 60000 })
    expect((await listSharedHistory())[0]).toMatchObject({ price: 6000 })
    // Flour went from ₱25.00 to ₱30.00 per unit on both items
    expect((await listItemHistory(cake.id))[0].lines['flour-Cake'].cost).toBe(3000)
    expect((await listItemHistory(brownies.id))[0].lines['flour-Brownies'].cost).toBe(3000)
    // Brownies' own price is untouched
    expect((await getProduct(brownies.id))?.sellingPrice).toBe(10000)
  })

  it('does nothing to the shared expense when it is not ticked', async () => {
    const { cake } = await setup()
    const plan = await planFor(cake, inputs)
    await applySimulation(cake.id, plan, inputs, { price: true, target: false, ownCosts: false, sharedIds: [] })
    expect((await listSharedExpenses())[0]).toMatchObject({ pricePaid: 50000 })
    expect(await listSharedHistory()).toHaveLength(1) // only the starting entry
  })
})

describe('scenarios', () => {
  it('saves what was typed and loads it onto the item as it is now', async () => {
    const { cake } = await setup()
    const inputs: SimulationInputs = {
      allCosts: up('5'),
      lines: { 'flour-Cake': up('20'), 'box-Cake': NO_CHANGE, 'deleted-line': up('9') },
      simulatedStrategy: { type: 'markup', rate: 0.4 },
    }
    const saved = await createScenario(scenarioFromInputs('  Flour hike ', cake, inputs))
    expect(saved.name).toBe('Flour hike')
    expect(Object.keys(saved.lines).sort()).toEqual(['deleted-line', 'flour-Cake']) // blank changes are not saved
    expect(await listScenarios(cake.id)).toHaveLength(1)

    const loaded = loadScenario(saved, cake)
    expect(loaded.skippedLines).toBe(1) // that expense no longer exists on the item
    expect(loaded.lines['flour-Cake']).toEqual(up('20'))
    expect(loaded.targetValue).toBe(0.4)

    const nowMargin: Product = { ...cake, strategy: { type: 'margin', rate: 0.3 } }
    expect(loadScenario(saved, nowMargin)).toMatchObject({ targetValue: undefined, targetSkipped: true })

    const names = new Map([['flour-Cake', 'Flour']])
    expect(describeScenario(saved, names, { allCosts: 'All costs', profit: 'Profit', unknownLine: '?' })).toBe(
      'All costs ▲5% · Flour ▲20% · ? ▲9% · Profit 40.0%',
    )
  })

  it('is removed with its item, and travels in backups', async () => {
    const { cake, brownies } = await setup()
    await createScenario(scenarioFromInputs('A', cake, { allCosts: up('5'), lines: {} }))
    await createScenario(scenarioFromInputs('B', brownies, { allCosts: up('5'), lines: {} }))
    const backup = JSON.parse(JSON.stringify(await exportBackup()))
    expect(backup.data.scenarios).toHaveLength(2)
    await importBackup(backup)
    expect(await db.scenarios.count()).toBe(2)
    await deleteProduct(cake.id)
    expect(await db.scenarios.count()).toBe(1)
  })
})
