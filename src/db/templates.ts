import { db } from './db'
import type { Product, ProductTemplate } from './types'

/** Saves a copy of the product's setup so a new product can start from it later. */
export async function saveProductAsTemplate(product: Product, templateName: string): Promise<ProductTemplate> {
  const template: ProductTemplate = {
    id: crypto.randomUUID(),
    name: templateName.trim() || product.name.trim() || 'My template',
    costingMethod: product.costingMethod,
    yieldUnits: product.yieldUnits,
    lines: structuredClone(product.lines),
    strategy: structuredClone(product.strategy),
    rounding: product.rounding ? structuredClone(product.rounding) : undefined,
    createdAt: Date.now(),
  }
  await db.templates.add(template)
  return template
}

/** All templates, A to Z. */
export async function listTemplates(): Promise<ProductTemplate[]> {
  return db.templates.orderBy('name').toArray()
}

export async function deleteTemplate(templateId: string): Promise<void> {
  await db.templates.delete(templateId)
}
