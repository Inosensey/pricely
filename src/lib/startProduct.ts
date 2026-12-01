import { createProduct, getSettings, type Product, type ProductTemplate } from '../db'
import { copyLinesWithNewIds, linesFromPreset, type Preset } from './presets'

/**
 * Both functions SAVE the new product straight away (with an empty name) and
 * return it, so the form that opens next is already editing a real saved record.
 * That is what makes "nothing is ever lost" possible.
 */

export async function startProductFromPreset(preset: Preset): Promise<Product> {
  const settings = await getSettings()
  return createProduct({
    name: '',
    costingMethod: preset.costingMethod,
    yieldUnits: preset.yieldUnits,
    lines: linesFromPreset(preset.lines),
    strategy: settings.defaultStrategy,
    rounding: settings.defaultRounding,
  })
}

export async function startProductFromTemplate(template: ProductTemplate): Promise<Product> {
  return createProduct({
    name: '',
    costingMethod: template.costingMethod,
    yieldUnits: template.yieldUnits,
    lines: copyLinesWithNewIds(template.lines),
    strategy: structuredClone(template.strategy),
    rounding: template.rounding ? structuredClone(template.rounding) : undefined,
  })
}
