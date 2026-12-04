import { ensureActiveBusiness, getActiveBusinessId } from './businesses'
import { db } from './db'
import type { Product } from './types'

export type NewProduct = Omit<Product, 'id' | 'businessId' | 'createdAt' | 'updatedAt' | 'status'> & {
  status?: Product['status']
}
export type ProductPatch = Partial<Omit<Product, 'id' | 'businessId' | 'createdAt' | 'updatedAt'>>

export async function createProduct(input: NewProduct): Promise<Product> {
  const now = Date.now()
  const product: Product = {
    status: 'active',
    ...input,
    id: crypto.randomUUID(),
    businessId: (await ensureActiveBusiness()).id,
    createdAt: now,
    updatedAt: now,
  }
  await db.products.add(product)
  return product
}

export async function getProduct(id: string): Promise<Product | undefined> {
  return db.products.get(id)
}

/** The open business's active items, A to Z. Pass true to get archived ones instead. */
export async function listProducts(archived = false): Promise<Product[]> {
  const businessId = await getActiveBusinessId()
  return db.products
    .where('businessId')
    .equals(businessId)
    .filter((product) => product.status === (archived ? 'archived' : 'active'))
    .sortBy('name')
}

export async function updateProduct(id: string, patch: ProductPatch): Promise<void> {
  const changed = await db.products.update(id, { ...patch, updatedAt: Date.now() })
  if (changed === 0) throw new Error(`Product ${id} not found`)
}

/** Archive instead of delete, so old records are never lost by accident. */
export const archiveProduct = (id: string) => updateProduct(id, { status: 'archived' })
export const restoreProduct = (id: string) => updateProduct(id, { status: 'active' })

/** Gone for good. Only offered for archived products, behind a confirmation. */
export async function deleteProduct(id: string): Promise<void> {
  await db.transaction('rw', db.products, db.itemHistory, db.scenarios, async () => {
    await db.products.delete(id)
    await db.itemHistory.where('productId').equals(id).delete()
    await db.scenarios.where('productId').equals(id).delete()
  })
}
