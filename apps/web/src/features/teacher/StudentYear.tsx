import { ApiError } from '@/lib/api'
import { StudentPerformanceCards } from './StudentPerformanceCards'
import type { useStudentYear } from './studentYearAccess'

/** Their 5-in-1 report, which a teacher can read for their own batches. */
export function StudentYear({ year }: { year: ReturnType<typeof useStudentYear> }) {
  if (!year.on) return null
  if (year.access === 'outside') return <StudentPerformanceCards report={undefined} loading={false} error={null} outsideBatches />
  const { report } = year
  // Kept as a fallback: a batch change the page hasn't seen yet still comes back as a 404.
  const outsideBatches = report.error instanceof ApiError && report.error.status === 404
  return <StudentPerformanceCards report={report.data} loading={year.access === 'unknown' || report.isPending} error={report.error?.message ?? null} outsideBatches={outsideBatches} />
}
