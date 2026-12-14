import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ALL, batchForProgram, savedFor } from './filters'

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage
})
afterEach(() => {
  // @ts-expect-error test stub
  delete globalThis.localStorage
})

describe('sidebar filters: the saved choice for the school', () => {
  it("is read again once the school is known (the teacher portal starts with no school, so the key changes)", () => {
    store.set('filters:teacher:s1', JSON.stringify({ programId: 'p-jee', batchId: 'b-jee' }))
    // First render: the teacher's school isn't loaded yet.
    const before = savedFor({ key: 'filters:teacher:none', programId: ALL, batchId: ALL }, 'filters:teacher:none')
    expect(before).toMatchObject({ programId: ALL, batchId: ALL })
    // The school arrives: the saved Batch 1 JEE comes back.
    expect(savedFor(before, 'filters:teacher:s1')).toEqual({ key: 'filters:teacher:s1', programId: 'p-jee', batchId: 'b-jee' })
  })

  it('keeps the same state while the key is unchanged, so a pick made this session stands', () => {
    const current = { key: 'filters:s1', programId: 'p-neet', batchId: ALL }
    expect(savedFor(current, 'filters:s1')).toBe(current)
  })

  it('a school with nothing saved starts from all programs and batches', () => {
    expect(savedFor({ key: 'filters:none', programId: 'x', batchId: 'y' }, 'filters:s2')).toEqual({ key: 'filters:s2', programId: ALL, batchId: ALL })
  })
})

describe('sidebar filters: changing the program', () => {
  const batches = [{ id: 'b-jee', programId: 'p-jee' }, { id: 'b-neet', programId: 'p-neet' }]

  it('keeps a batch of the new program', () => {
    expect(batchForProgram(batches, 'b-jee', 'p-jee')).toBe('b-jee')
  })

  it('clears a batch of another program', () => {
    expect(batchForProgram(batches, 'b-jee', 'p-neet')).toBe(ALL)
  })

  it('resets the batch to All when Program is set to All (#125)', () => {
    expect(batchForProgram(batches, 'b-jee', ALL)).toBe(ALL)
  })
})
