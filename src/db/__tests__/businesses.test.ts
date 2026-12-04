import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { CostingDB } from '../db'
import {
  countBusinessData,
  createBusiness,
  createChannel,
  createProduct,
  createSharedExpense,
  db,
  deleteBusiness,
  ensureActiveBusiness,
  exportBackup,
  getActiveBusiness,
  getSettings,
  importBackup,
  listBusinesses,
  listChannels,
  listProducts,
  listSharedExpenses,
  renameBusiness,
  saveSettings,
  switchBusiness,
  type NewProduct,
} from '../index'

const item = (name: string): NewProduct => ({
  name,
  costingMethod: 'production',
  lines: [],
  yieldUnits: 1,
  strategy: { type: 'markup', rate: 0.3 },
})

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
    ].map((t) => t.clear()),
  )
})

describe('businesses', () => {
  it('makes one business on first use and keeps it', async () => {
    const first = await ensureActiveBusiness()
    const again = await ensureActiveBusiness()
    expect(again.id).toBe(first.id)
    expect(await listBusinesses()).toHaveLength(1)
  })

  it('keeps items, places and shared expenses separate per business', async () => {
    await createProduct(item('Cake'))
    await createChannel({ name: 'Shopee', feeRate: 0.1, fixedFee: 0 })
    await createSharedExpense({ kind: 'bill', name: 'Rent', rule: 'spread', amount: 100000 })

    await createBusiness('Laundry')
    expect(await listProducts()).toEqual([])
    expect(await listChannels()).toEqual([])
    expect(await listSharedExpenses()).toEqual([])

    await createProduct(item('Wash and fold'))
    expect((await listProducts()).map((p) => p.name)).toEqual(['Wash and fold'])

    const [first] = (await listBusinesses()).filter((b) => b.name !== 'Laundry')
    await switchBusiness(first.id)
    expect((await listProducts()).map((p) => p.name)).toEqual(['Cake'])
    expect(await listChannels()).toHaveLength(1)
    expect(await listSharedExpenses()).toHaveLength(1)
  })

  it('keeps the name and units per month per business, and the backup reminder shared', async () => {
    await saveSettings({ businessName: 'Bakery', unitsPerMonth: 400, lastBackupAt: 123 })
    await createBusiness('Laundry')
    const laundry = await getSettings()
    expect(laundry.businessName).toBe('Laundry')
    expect(laundry.unitsPerMonth).toBeUndefined()
    expect(laundry.lastBackupAt).toBe(123)
    await saveSettings({ unitsPerMonth: 90 })
    const bakery = (await listBusinesses()).find((b) => b.name === 'Bakery')!
    expect(bakery.unitsPerMonth).toBe(400)
    expect((await getActiveBusiness())?.unitsPerMonth).toBe(90)
  })

  it('renames, but never to an empty name', async () => {
    const business = await ensureActiveBusiness()
    await renameBusiness(business.id, '  Cakes by Ana ')
    await renameBusiness(business.id, '   ')
    expect((await getActiveBusiness())?.name).toBe('Cakes by Ana')
  })

  it('deletes a business with everything inside it, and opens another one', async () => {
    const bakery = await ensureActiveBusiness()
    await createProduct(item('Cake'))
    const laundry = await createBusiness('Laundry')
    await createProduct(item('Wash'))
    await createChannel({ name: 'Walk-in', feeRate: 0, fixedFee: 0 })
    expect(await countBusinessData(laundry.id)).toEqual({ items: 1, places: 1, shared: 0 })

    await deleteBusiness(laundry.id)
    expect((await getActiveBusiness())?.id).toBe(bakery.id)
    expect(await db.products.count()).toBe(1)
    expect(await db.channels.count()).toBe(0)
  })

  it('refuses to delete the last business', async () => {
    const only = await ensureActiveBusiness()
    await expect(deleteBusiness(only.id)).rejects.toThrow('at least one')
  })

  it('keeps a shared expense in its business when edited', async () => {
    const created = await createSharedExpense({ kind: 'bill', name: 'Rent', rule: 'spread', amount: 100 })
    const bakery = await getActiveBusiness()
    await createBusiness('Laundry')
    const { updateSharedExpense } = await import('../index')
    await updateSharedExpense(created.id, { kind: 'bill', name: 'Rent', rule: 'spread', amount: 200 })
    expect((await db.sharedExpenses.get(created.id))?.businessId).toBe(bakery?.id)
  })
})

describe('backup with businesses', () => {
  it('round-trips every business and remembers the open one', async () => {
    await createProduct(item('Cake'))
    await createBusiness('Laundry')
    await createProduct(item('Wash'))
    const backup = await exportBackup()
    expect(backup.version).toBe(5)

    await Promise.all([db.businesses.clear(), db.products.clear(), db.settings.clear()])
    const result = await importBackup(JSON.parse(JSON.stringify(backup)))
    expect(result.businesses).toBe(2)
    expect((await getActiveBusiness())?.name).toBe('Laundry')
    expect((await listProducts()).map((p) => p.name)).toEqual(['Wash'])
  })

  it('restores an old (version 3) backup into one business named after the old business name', async () => {
    const old = {
      app: 'costing-manager',
      version: 3,
      exportedAt: 1,
      data: {
        products: [{ ...item('Cake'), id: 'p1', status: 'active', createdAt: 1, updatedAt: 1 }],
        channels: [{ id: 'c1', name: 'Shopee', feeRate: 0.1, fixedFee: 0 }],
        templates: [],
        sharedExpenses: [{ id: 's1', kind: 'bill', name: 'Rent', rule: 'spread', amount: 5 }],
        settings: { businessName: 'Cakes by Ana', currency: 'PHP', unitsPerMonth: 300 },
      },
    }
    await importBackup(old)
    const business = await getActiveBusiness()
    expect(business?.name).toBe('Cakes by Ana')
    expect(business?.unitsPerMonth).toBe(300)
    expect(await listProducts()).toHaveLength(1)
    expect(await listChannels()).toHaveLength(1)
    expect(await listSharedExpenses()).toHaveLength(1)
  })

  it('rejects a file whose items point at a business that is not in it', async () => {
    const file = await exportBackup().then(() => ({
      app: 'costing-manager',
      version: 4,
      exportedAt: 1,
      data: {
        businesses: [{ id: 'b1', name: 'A', createdAt: 1 }],
        products: [{ ...item('Cake'), id: 'p1', businessId: 'nope', status: 'active', createdAt: 1, updatedAt: 1 }],
        channels: [],
        templates: [],
        sharedExpenses: [],
        settings: null,
      },
    }))
    await expect(importBackup(file)).rejects.toThrow('damaged')
  })
})

describe('upgrading an existing (version 3) database', () => {
  it('files everything under one business and keeps the name and units per month', async () => {
    const name = 'upgrade-test'
    // The database as the current live app (version 3) has it
    const oldDb = new Dexie(name)
    oldDb.version(1).stores({ products: 'id, status, name, updatedAt', channels: 'id', settings: 'key' })
    oldDb.version(2).stores({ templates: 'id, name' })
    oldDb.version(3).stores({ sharedExpenses: 'id, kind' })
    await oldDb.table('products').add({ id: 'p1', name: 'Cake', status: 'active', lines: [] })
    await oldDb.table('channels').add({ id: 'c1', name: 'Shopee' })
    await oldDb.table('sharedExpenses').add({ id: 's1', kind: 'bill', name: 'Rent' })
    await oldDb.table('settings').put({
      key: 'app',
      value: { businessName: 'Cakes by Ana', currency: 'PHP', unitsPerMonth: 250, lastBackupAt: 9 },
    })
    oldDb.close()

    const upgraded = new CostingDB(name)
    const businesses = await upgraded.businesses.toArray()
    expect(businesses).toHaveLength(1)
    expect(businesses[0]).toMatchObject({ name: 'Cakes by Ana', unitsPerMonth: 250 })
    const id = businesses[0].id
    expect((await upgraded.products.get('p1'))?.businessId).toBe(id)
    expect((await upgraded.channels.get('c1'))?.businessId).toBe(id)
    expect((await upgraded.sharedExpenses.get('s1'))?.businessId).toBe(id)
    expect(await upgraded.settings.get('active')).toEqual({ key: 'active', value: id })
    expect(await upgraded.settings.get('app')).toEqual({ key: 'app', value: { currency: 'PHP', lastBackupAt: 9 } })
    upgraded.close()
  })
})
