import { describe, expect, it } from 'vitest'
import type { CostLine } from '../../engine'
import { COST_GROUPS, groupBatchTotal, groupOf } from '../costGroups'
import { PRESETS, copyLinesWithNewIds, createBlankLine, linesFromPreset } from '../presets'

const flat = (id: string, amount: number, group?: CostLine['group']): CostLine => ({
  id,
  name: id,
  category: '',
  group,
  basis: 'perBatch',
  calc: { kind: 'flat', amount },
})

describe('groupOf', () => {
  it('lines saved before groups existed count as going into the product', () => {
    expect(groupOf(flat('old', 100))).toBe('direct')
  })

  it('keeps an explicit group', () => {
    expect(groupOf(flat('rent', 100, 'indirect'))).toBe('indirect')
  })

  it('shows the product group first', () => {
    expect(COST_GROUPS).toEqual(['direct', 'indirect'])
  })
})

describe('groupBatchTotal', () => {
  const lines = [flat('flour', 8000, 'direct'), flat('old line', 2000), flat('electricity', 5000, 'indirect')]

  it('adds up each group on its own', () => {
    expect(groupBatchTotal(lines, 1, 'direct').toNumber()).toBe(10000) // 8000 + the old line
    expect(groupBatchTotal(lines, 1, 'indirect').toNumber()).toBe(5000)
  })

  it('both groups together make the whole batch cost', () => {
    const both = groupBatchTotal(lines, 1, 'direct').plus(groupBatchTotal(lines, 1, 'indirect'))
    expect(both.toNumber()).toBe(15000)
  })

  it('is zero for a group with no lines', () => {
    expect(groupBatchTotal([flat('flour', 8000)], 1, 'indirect').toNumber()).toBe(0)
  })

  it('skips a line that cannot be worked out yet instead of failing', () => {
    const broken: CostLine = {
      id: 'broken',
      name: 'Broken',
      category: '',
      basis: 'perBatch',
      calc: { kind: 'priced', pricePaid: 1000, purchaseQty: 1, purchaseUnit: 'kg', usedQty: 1, usedUnit: 'liter' },
    }
    expect(groupBatchTotal([flat('flour', 8000), broken], 1, 'direct').toNumber()).toBe(8000)
  })
})

describe('new lines and starter lists', () => {
  it('a blank line goes into the group of the button that was tapped', () => {
    expect(createBlankLine('indirect').group).toBe('indirect')
    expect(createBlankLine().group).toBe('direct')
  })

  it('every starter line has a group', () => {
    for (const preset of PRESETS) {
      for (const line of linesFromPreset(preset.lines)) expect(line.group).toBeDefined()
    }
  })

  it('the bakery starter puts gas / electricity under running the business', () => {
    const food = PRESETS.find((preset) => preset.id === 'food')!
    const gas = food.lines.find((line) => line.name === 'Gas / electricity')
    expect(gas?.group).toBe('indirect')
  })

  it('copying lines for a template keeps their group', () => {
    const copied = copyLinesWithNewIds([flat('rent', 100, 'indirect')])
    expect(copied[0].group).toBe('indirect')
  })
})
