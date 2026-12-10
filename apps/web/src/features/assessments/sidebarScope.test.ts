import { describe, expect, it } from 'vitest'
import { ALL } from '@/features/academic/filters'
import { sidebarScope, testsQuery } from './sidebarScope'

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
