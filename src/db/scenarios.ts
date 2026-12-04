import { ensureActiveBusiness } from './businesses'
import { db } from './db'
import type { Scenario } from './types'

export type NewScenario = Omit<Scenario, 'id' | 'businessId' | 'createdAt'>

export async function createScenario(input: NewScenario): Promise<Scenario> {
  const businessId = (await ensureActiveBusiness()).id
  const scenario: Scenario = {
    ...input,
    name: input.name.trim() || 'My scenario',
    id: crypto.randomUUID(),
    businessId,
    createdAt: Date.now(),
  }
  await db.scenarios.add(scenario)
  return scenario
}

/** One item's saved scenarios, newest first. */
export async function listScenarios(productId: string): Promise<Scenario[]> {
  const all = await db.scenarios.where('productId').equals(productId).sortBy('createdAt')
  return all.reverse()
}

export const deleteScenario = (id: string) => db.scenarios.delete(id)
