import { ensureActiveBusiness, getActiveBusinessId } from './businesses'
import { db } from './db'
import type { SavedChannel } from './types'

/** A "place you sell", like Shopee or In person. The fee is one combined percentage plus an optional flat fee. */
export type NewChannel = Pick<SavedChannel, 'name' | 'feeRate' | 'fixedFee'>
export type ChannelPatch = Partial<NewChannel>

export async function createChannel(input: NewChannel): Promise<SavedChannel> {
  const businessId = (await ensureActiveBusiness()).id
  const channel: SavedChannel = { ...input, name: input.name.trim(), id: crypto.randomUUID(), businessId }
  await db.channels.add(channel)
  return channel
}

/** The open business's places, A to Z, ignoring capital letters. */
export async function listChannels(): Promise<SavedChannel[]> {
  const allChannels = await db.channels.where('businessId').equals(await getActiveBusinessId()).toArray()
  return allChannels.sort((first, second) => first.name.localeCompare(second.name, undefined, { sensitivity: 'base' }))
}

export async function updateChannel(id: string, patch: ChannelPatch): Promise<void> {
  const cleanedPatch = patch.name === undefined ? patch : { ...patch, name: patch.name.trim() }
  const changedCount = await db.channels.update(id, cleanedPatch)
  if (changedCount === 0) throw new Error(`Channel ${id} not found`)
}

/**
 * Deletes the place AND unlinks it from every product that used it, in one transaction.
 * Those products simply go back to "no fees". Their saved selling prices are untouched.
 */
export async function deleteChannel(id: string): Promise<void> {
  await db.transaction('rw', db.channels, db.products, async () => {
    await db.channels.delete(id)
    await db.products
      .filter((product) => product.channelId === id)
      .modify((product) => {
        delete product.channelId
      })
  })
}
