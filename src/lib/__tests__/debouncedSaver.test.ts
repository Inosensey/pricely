import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDebouncedSaver, type SaveStatus } from '../debouncedSaver'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

function setup(save: (value: string) => Promise<void> = async () => {}, delayMs = 600) {
  const saveSpy = vi.fn(save)
  const statuses: SaveStatus[] = []
  const saver = createDebouncedSaver<string>({
    save: saveSpy,
    delayMs,
    onStatusChange: (status) => statuses.push(status),
  })
  return { saver, saveSpy, statuses }
}

describe('createDebouncedSaver', () => {
  it('waits for a pause in typing, then saves once with the newest value', async () => {
    const { saver, saveSpy, statuses } = setup()
    saver.schedule('a')
    await vi.advanceTimersByTimeAsync(300)
    saver.schedule('ab')
    await vi.advanceTimersByTimeAsync(300)
    saver.schedule('abc')
    await vi.advanceTimersByTimeAsync(599)
    expect(saveSpy).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(saveSpy).toHaveBeenCalledWith('abc')
    expect(statuses.at(-1)).toBe('saved')
  })

  it('shows "saving" as soon as something changes, before the save runs', () => {
    const { saver, statuses } = setup()
    saver.schedule('a')
    expect(statuses).toEqual(['saving'])
    expect(saver.hasPending()).toBe(true)
  })

  it('flush() saves right away, so closing the form never loses a change', async () => {
    const { saver, saveSpy } = setup()
    saver.schedule('draft')
    await saver.flush()
    expect(saveSpy).toHaveBeenCalledWith('draft')
    expect(saver.hasPending()).toBe(false)

    await vi.advanceTimersByTimeAsync(2000) // the old timer must not save a second time
    expect(saveSpy).toHaveBeenCalledTimes(1)
  })

  it('flush() with nothing waiting does nothing', async () => {
    const { saver, saveSpy, statuses } = setup()
    await saver.flush()
    expect(saveSpy).not.toHaveBeenCalled()
    expect(statuses).toEqual([])
  })

  it('reports an error, and keeps working afterwards', async () => {
    let shouldFail = true
    const { saver, saveSpy, statuses } = setup(async () => {
      if (shouldFail) throw new Error('disk full')
    })
    saver.schedule('one')
    await saver.flush()
    expect(statuses.at(-1)).toBe('error')

    shouldFail = false
    saver.schedule('two')
    await saver.flush()
    expect(saveSpy).toHaveBeenCalledTimes(2)
    expect(statuses.at(-1)).toBe('saved')
  })

  it('never lets an older save finish after a newer one', async () => {
    const finishedOrder: string[] = []
    const { saver } = setup(async (value) => {
      // the first save is slow, the second is instant
      if (value === 'first') await new Promise((resolve) => setTimeout(resolve, 1000))
      finishedOrder.push(value)
    })
    saver.schedule('first')
    const firstFlush = saver.flush()
    saver.schedule('second')
    const secondFlush = saver.flush()

    await vi.advanceTimersByTimeAsync(1000)
    await Promise.all([firstFlush, secondFlush])
    expect(finishedOrder).toEqual(['first', 'second'])
  })
})
