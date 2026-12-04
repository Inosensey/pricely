// This line fakes IndexedDB inside Node so the tests can run without a browser.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  archiveProduct,
  createProduct,
  db,
  deleteTemplate,
  exportBackup,
  listTemplates,
  saveProductAsTemplate,
  getSettings,
  importBackup,
  listProducts,
  saveSettings,
  updateProduct,
  type NewProduct,
} from '../index'

const cake = (name = 'Chocolate Cake'): NewProduct => ({
  name,
  costingMethod: 'production',
  lines: [
    { id: 'flour', name: 'Flour', category: 'material', basis: 'perBatch', calc: { kind: 'flat', amount: 8000 } },
  ],
  yieldUnits: 5,
  strategy: { type: 'margin', rate: 0.3 },
})

beforeEach(async () => {
  await Promise.all([
    db.products.clear(),
    db.channels.clear(),
    db.settings.clear(),
    db.templates.clear(),
    db.sharedExpenses.clear(),
  ])
})

describe('products', () => {
  it('creates a product with an id, timestamps and active status', async () => {
    const p = await createProduct(cake())
    expect(p.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(p.status).toBe('active')
    expect(p.createdAt).toBe(p.updatedAt)
  })

  it('lists active products A to Z and hides archived ones', async () => {
    const b = await createProduct(cake('Brownies'))
    await createProduct(cake('Apple Pie'))
    await archiveProduct(b.id)
    expect((await listProducts()).map((p) => p.name)).toEqual(['Apple Pie'])
    expect((await listProducts(true)).map((p) => p.name)).toEqual(['Brownies'])
  })

  it('updates fields and bumps updatedAt, and keeps nested cost lines intact', async () => {
    const p = await createProduct(cake())
    await new Promise((r) => setTimeout(r, 5))
    await updateProduct(p.id, { yieldUnits: 10 })
    const [saved] = await listProducts()
    expect(saved.yieldUnits).toBe(10)
    expect(saved.updatedAt).toBeGreaterThan(p.updatedAt)
    expect(saved.lines).toHaveLength(1)
  })

  it('throws when updating a product that does not exist', async () => {
    await expect(updateProduct('nope', { name: 'x' })).rejects.toThrow()
  })
})

describe('settings', () => {
  it('returns defaults until something is saved, then merges changes', async () => {
    expect((await getSettings()).currency).toBe('PHP')
    await saveSettings({ businessName: 'Mat Bakes' })
    const s = await getSettings()
    expect(s.businessName).toBe('Mat Bakes')
    expect(s.currency).toBe('PHP')
  })
})

describe('backup', () => {
  it('round-trips: export, wipe, import gives back the same data', async () => {
    await createProduct(cake('Cake'))
    await saveSettings({ businessName: 'Mat Bakes' })
    const backup = await exportBackup()

    await Promise.all([db.products.clear(), db.settings.clear()])
    expect(await listProducts()).toHaveLength(0)

    // goes through JSON like a real file would
    const result = await importBackup(JSON.parse(JSON.stringify(backup)))
    expect(result.products).toBe(1)
    expect((await listProducts())[0].name).toBe('Cake')
    expect((await getSettings()).businessName).toBe('Mat Bakes')
  })

  it('import replaces existing data', async () => {
    await createProduct(cake('Old'))
    const backup = await exportBackup()
    await createProduct(cake('Newer, not in backup'))
    await importBackup(backup)
    expect((await listProducts()).map((p) => p.name)).toEqual(['Old'])
  })

  it('rejects files that are not backups and leaves existing data alone', async () => {
    await createProduct(cake('Keep me'))
    await expect(importBackup({ hello: 'world' })).rejects.toThrow(/not a Pricely backup/)
    await expect(importBackup({ app: 'costing-manager', version: 99, data: {} })).rejects.toThrow(/newer version/)
    await expect(
      importBackup({ app: 'costing-manager', version: 1, data: { products: [{ id: 1 }], channels: [] } }),
    ).rejects.toThrow(/cannot be read/)
    expect(await listProducts()).toHaveLength(1)
  })
})

describe('templates', () => {
  it('saves a copy of a product setup, listed A to Z', async () => {
    const product = await createProduct(cake('Cake'))
    await saveProductAsTemplate(product, 'Zebra cake')
    await saveProductAsTemplate(product, '  Apple cake ')
    expect((await listTemplates()).map((template) => template.name)).toEqual(['Apple cake', 'Zebra cake'])
  })

  it('keeps its own copy of the lines, so later edits to the product do not change it', async () => {
    const product = await createProduct(cake('Cake'))
    const template = await saveProductAsTemplate(product, 'Base')
    product.lines[0].name = 'Changed afterwards'
    const [stored] = await listTemplates()
    expect(stored.id).toBe(template.id)
    expect(stored.lines[0].name).toBe('Flour')
  })

  it('can be deleted', async () => {
    const product = await createProduct(cake('Cake'))
    const template = await saveProductAsTemplate(product, 'Base')
    await deleteTemplate(template.id)
    expect(await listTemplates()).toHaveLength(0)
  })

  it('travels with backups', async () => {
    const product = await createProduct(cake('Cake'))
    await saveProductAsTemplate(product, 'Base')
    const backup = await exportBackup()
    expect(backup.data.templates).toHaveLength(1)

    await db.templates.clear()
    const result = await importBackup(JSON.parse(JSON.stringify(backup)))
    expect(result.templates).toBe(1)
    expect((await listTemplates())[0].name).toBe('Base')
  })

  it('still restores old version-1 backups that have no templates', async () => {
    const product = await createProduct(cake('Cake'))
    await saveProductAsTemplate(product, 'Will be replaced')
    const oldStyleBackup = {
      app: 'costing-manager',
      version: 1,
      exportedAt: 0,
      data: { products: [product], channels: [], settings: null },
    }
    const result = await importBackup(oldStyleBackup)
    expect(result).toEqual({ businesses: 1, products: 1, channels: 0, templates: 0, sharedExpenses: 0 })
    expect(await listTemplates()).toHaveLength(0)
  })
})
