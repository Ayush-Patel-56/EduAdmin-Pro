import { describe, expect, it } from 'vitest'
import { clampMonth, monthRange } from './months'

describe('fee billing months (#106)', () => {
  it('covers the twelve months of the academic year from the school start month', () => {
    expect(monthRange('2026-27', 4)).toEqual({ min: '2026-04', max: '2027-03' })
    expect(monthRange('2026-27', 6)).toEqual({ min: '2026-06', max: '2027-05' })
    expect(monthRange('2026-27', 1)).toEqual({ min: '2026-01', max: '2026-12' })
    expect(monthRange('bad', 4)).toBeNull()
  })

  it('pulls a month outside the year back to its nearest end', () => {
    const range = monthRange('2026-27', 4)
    expect(clampMonth('2025-11', range)).toBe('2026-04')
    expect(clampMonth('2028-01', range)).toBe('2027-03')
    expect(clampMonth('2026-12', range)).toBe('2026-12')
    expect(clampMonth('2026-12', null)).toBe('2026-12')
  })
})
