import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, getProduct, saveProductAsTemplate, saveSettings, listTemplates } from '../../db'
import { PRESETS } from '../presets'
import { startProductFromPreset, startProductFromTemplate } from '../startProduct'

beforeEach(async () => {
  await Promise.all([db.products.clear(), db.settings.clear(), db.templates.clear()])
})

describe('starting a product', () => {
  it('saves the new product immediately, with an empty name and the preset lines', async () => {
    const food = PRESETS.find((preset) => preset.id === 'food')!
    const product = await startProductFromPreset(food)

    const saved = await getProduct(product.id)
    expect(saved?.name).toBe('')
    expect(saved?.lines.map((line) => line.name)).toEqual(food.lines.map((line) => line.name))
    expect(saved?.costingMethod).toBe('production')
  })

  it('uses the default strategy and rounding from Settings', async () => {
    await saveSettings({
      defaultStrategy: { type: 'margin', rate: 0.25 },
      defaultRounding: { step: 500, direction: 'up' },
    })
    const product = await startProductFromPreset(PRESETS.find((preset) => preset.id === 'blank')!)
    expect(product.strategy).toEqual({ type: 'margin', rate: 0.25 })
    expect(product.rounding).toEqual({ step: 500, direction: 'up' })
  })

  it('starts from a saved template: same lines and amounts, but new ids and an empty name', async () => {
    const original = await startProductFromPreset(PRESETS.find((preset) => preset.id === 'reseller')!)
    original.lines[0] = { ...original.lines[0], calc: { kind: 'flat', amount: 150000 } }
    original.name = 'Water bottles'
    const template = await saveProductAsTemplate(original, '  Bottle reseller  ')
    expect(template.name).toBe('Bottle reseller')

    const [savedTemplate] = await listTemplates()
    const copy = await startProductFromTemplate(savedTemplate)
    expect(copy.name).toBe('')
    expect(copy.lines[0].calc).toEqual({ kind: 'flat', amount: 150000 })
    expect(copy.lines[0].id).not.toBe(original.lines[0].id)
  })
})
