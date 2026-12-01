import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  createChannel,
  createProduct,
  db,
  deleteChannel,
  exportBackup,
  importBackup,
  listChannels,
  listProducts,
  updateChannel,
  type NewProduct,
} from '../index'

const simpleProduct = (name: string, channelId?: string): NewProduct => ({
  name,
  costingMethod: 'production',
  lines: [],
  yieldUnits: 1,
  strategy: { type: 'markup', rate: 0.3 },
  channelId,
})

beforeEach(async () => {
  await Promise.all([db.products.clear(), db.channels.clear(), db.settings.clear(), db.templates.clear()])
})

describe('channels (places you sell)', () => {
  it('creates a place with an id and a trimmed name', async () => {
    const channel = await createChannel({ name: '  Shopee ', feeRate: 0.12, fixedFee: 200 })
    expect(channel.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(channel.name).toBe('Shopee')
    expect(channel.feeRate).toBe(0.12)
  })

  it('lists places A to Z, ignoring capital letters', async () => {
    await createChannel({ name: 'shopee', feeRate: 0.1, fixedFee: 0 })
    await createChannel({ name: 'Lazada', feeRate: 0.1, fixedFee: 0 })
    await createChannel({ name: 'Facebook', feeRate: 0, fixedFee: 0 })
    expect((await listChannels()).map((channel) => channel.name)).toEqual(['Facebook', 'Lazada', 'shopee'])
  })

  it('updates a place, and rejects one that does not exist', async () => {
    const channel = await createChannel({ name: 'Shopee', feeRate: 0.1, fixedFee: 0 })
    await updateChannel(channel.id, { feeRate: 0.15 })
    expect((await listChannels())[0].feeRate).toBe(0.15)
    await expect(updateChannel('nope', { feeRate: 0.2 })).rejects.toThrow()
  })

  it('deleting a place unlinks products that used it, and leaves other products alone', async () => {
    const shopee = await createChannel({ name: 'Shopee', feeRate: 0.12, fixedFee: 0 })
    const lazada = await createChannel({ name: 'Lazada', feeRate: 0.1, fixedFee: 0 })
    await createProduct({ ...simpleProduct('On Shopee', shopee.id), sellingPrice: 15000 })
    await createProduct(simpleProduct('On Lazada', lazada.id))

    await deleteChannel(shopee.id)

    const products = await listProducts()
    const onShopee = products.find((product) => product.name === 'On Shopee')
    const onLazada = products.find((product) => product.name === 'On Lazada')
    expect(onShopee?.channelId).toBeUndefined()
    expect(onShopee?.sellingPrice).toBe(15000) // the saved price is untouched
    expect(onLazada?.channelId).toBe(lazada.id)
    expect((await listChannels()).map((channel) => channel.name)).toEqual(['Lazada'])
  })

  it('travels with backups', async () => {
    const shopee = await createChannel({ name: 'Shopee', feeRate: 0.12, fixedFee: 200 })
    await createProduct(simpleProduct('Thing', shopee.id))
    const backup = await exportBackup()

    await Promise.all([db.products.clear(), db.channels.clear()])
    await importBackup(JSON.parse(JSON.stringify(backup)))

    const [restoredChannel] = await listChannels()
    expect(restoredChannel).toMatchObject({ name: 'Shopee', feeRate: 0.12, fixedFee: 200 })
    expect((await listProducts())[0].channelId).toBe(restoredChannel.id)
  })
})
