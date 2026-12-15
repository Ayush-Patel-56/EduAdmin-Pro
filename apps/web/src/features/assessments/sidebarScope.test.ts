import { describe, expect, it } from 'vitest'
import { ALL } from '@/features/academic/filters'
import { sidebarScope, testsQuery, testsSubtitle } from './sidebarScope'

describe('sidebarScope', () => {
  it('nothing picked in the sidebar narrows nothing', () => {
    expect(sidebarScope({ programId: ALL, batchId: ALL })).toEqual({})
  })

  it('a program, or a batch with its program, narrows the tests to them', () => {
    expect(sidebarScope({ programId: 'p1', batchId: ALL })).toEqual({ programId: 'p1' })
    expect(sidebarScope({ programId: 'p1', batchId: 'b1' })).toEqual({ programId: 'p1', batchId: 'b1' })
  })
})

describe('testsQuery', () => {
  it("the sidebar's program and batch go with the table's own filters", () => {
    expect(testsQuery({ type: 'DPP', page: 2, pageSize: 20 }, { programId: 'p1', batchId: 'b1' })).toEqual({ type: 'DPP', page: 2, pageSize: 20, programId: 'p1', batchId: 'b1' })
  })

  it('the sidebar decides program and batch, whatever the table held before', () => {
    expect(testsQuery({ programId: 'old', batchId: 'old', page: 1 }, {})).toEqual({ page: 1 })
  })
})

describe('testsSubtitle (#163)', () => {
  const options = {
    programs: [{ id: 'p1', name: 'JEE' }],
    batches: [{ id: 'b1', name: 'JEE A', program: { id: 'p1', name: 'JEE' } }],
  }

  it('names the batch, or the program, picked in the sidebar', () => {
    expect(testsSubtitle(true, { programId: 'p1', batchId: 'b1' }, options, false)).toBe('Tests scheduled for JEE A (JEE).')
    expect(testsSubtitle(true, { programId: 'p1' }, options, true)).toBe('Tests scheduled for JEE.')
    expect(testsSubtitle(false, { programId: 'p1' }, options, false)).toBe('Tests of JEE. Open one to build its paper or enter results.')
  })

  it('says the list is filtered when only the table filters narrow it, and describes the whole list otherwise', () => {
    expect(testsSubtitle(true, {}, options, true)).toBe('Filtered tests.')
    expect(testsSubtitle(true, {}, options, false)).toBe('Every test scheduled in the school.')
    expect(testsSubtitle(false, {}, options, false)).toBe('Tests of your batches. Open one to build its paper or enter results.')
  })
})
