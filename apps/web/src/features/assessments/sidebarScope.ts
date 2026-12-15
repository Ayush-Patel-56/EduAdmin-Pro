import { ALL, type AcademicFilters } from '@/features/academic/filters'
import type { Options, TestFilters } from './api'

export type SidebarScope = { programId?: string; batchId?: string }

/** The sidebar's Program → Batch choice as test-list filters ("All" narrows nothing). */
export function sidebarScope(f: Pick<AcademicFilters, 'programId' | 'batchId'>): SidebarScope {
  return {
    ...(f.programId !== ALL && { programId: f.programId }),
    ...(f.batchId !== ALL && { batchId: f.batchId }),
  }
}

/**
 * The line under the tests table's title: it names the sidebar's batch or program, says
 * "Filtered tests." when only the table's own filters narrow the list, and otherwise
 * describes the whole list.
 */
export function testsSubtitle(
  admin: boolean,
  scope: SidebarScope,
  options: Pick<Options, 'programs' | 'batches'>,
  tableFiltered: boolean,
): string {
  const batch = scope.batchId ? options.batches.find((b) => b.id === scope.batchId) : undefined
  const program = scope.programId ? options.programs.find((p) => p.id === scope.programId) : undefined
  const named = batch ? `${batch.name} (${batch.program.name})` : program?.name
  if (named) return admin ? `Tests scheduled for ${named}.` : `Tests of ${named}. Open one to build its paper or enter results.`
  if (tableFiltered) return 'Filtered tests.'
  return admin ? 'Every test scheduled in the school.' : 'Tests of your batches. Open one to build its paper or enter results.'
}

/** The table's own filters, with program and batch always taken from the sidebar. */
export function testsQuery(filters: TestFilters, scope: SidebarScope): TestFilters {
  const { programId: _p, batchId: _b, ...rest } = filters
  return { ...rest, ...scope }
}
