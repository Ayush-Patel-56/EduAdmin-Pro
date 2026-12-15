const pad2 = (n: number) => String(n).padStart(2, '0')

export type MonthRange = { min: string; max: string }

/** The billing months ("2026-04" to "2027-03") of an academic year like "2026-27", for a school whose year starts in `startMonth`. */
export function monthRange(academicYear: string, startMonth: number): MonthRange | null {
  const start = Number(/^(\d{4})-\d{2}$/.exec(academicYear)?.[1])
  if (!start) return null
  const min = `${start}-${pad2(startMonth)}`
  const max = startMonth === 1 ? `${start}-12` : `${start + 1}-${pad2(startMonth - 1)}`
  return { min, max }
}

/** Keeps a "YYYY-MM" month inside the range, so the picker never opens on a month the API will refuse. */
export const clampMonth = (month: string, range: MonthRange | null) =>
  !range ? month : month < range.min ? range.min : month > range.max ? range.max : month
