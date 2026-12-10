import { describe, expect, it } from 'vitest'
import { batchClassOptions } from './classLevels'

const ALL = [6, 7, 8, 9, 10, 11, 12]

describe('batchClassOptions', () => {
  it("offers only the school's own grades: 8th to 12th is Class 8 to Class 12", () => {
    expect(batchClassOptions(['8th', '9th', '10th', '11th', '12th'], ALL)).toEqual([8, 9, 10, 11, 12])
  })

  it('classes that are not a grade (12th Pass, Repeater) add nothing', () => {
    expect(batchClassOptions(['11th', '12th', '12th Pass', 'Repeater'], ALL)).toEqual([11, 12])
    expect(batchClassOptions(['12th Pass'], ALL)).toEqual([])
  })

  it("keeps an edited batch's own class even if the school no longer offers it", () => {
    expect(batchClassOptions(['8th', '9th'], ALL, 6)).toEqual([6, 8, 9])
    expect(batchClassOptions(['8th', '9th'], ALL, 9)).toEqual([8, 9])
  })

  it("until the school's classes load, every level", () => {
    expect(batchClassOptions(undefined, ALL)).toEqual(ALL)
  })
})
