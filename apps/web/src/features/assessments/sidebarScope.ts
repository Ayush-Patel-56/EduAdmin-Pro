import { ALL, type AcademicFilters } from '@/features/academic/filters'
import type { TestFilters } from './api'

export type SidebarScope = { programId?: string; batchId?: string }

/** The sidebar's Program → Batch choice as test-list filters ("All" narrows nothing). */
export function sidebarScope(f: Pick<AcademicFilters, 'programId' | 'batchId'>): SidebarScope {
  return {
    ...(f.programId !== ALL && { programId: f.programId }),
    ...(f.batchId !== ALL && { batchId: f.batchId }),
  }
}

/** The table's own filters, with program and batch always taken from the sidebar. */
export function testsQuery(filters: TestFilters, scope: SidebarScope): TestFilters {
  const { programId: _p, batchId: _b, ...rest } = filters
  return { ...rest, ...scope }
}
