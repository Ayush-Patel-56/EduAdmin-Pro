import { reportsBase, useStudentReport } from '@/features/student-reports/api'
import { useSchoolFeatureState } from '@/features/school-features/useSchoolFeatures'

/** Whether the teacher may read a student's report: 'unknown' until the student's batch is known. */
export type ReportAccess = 'own' | 'outside' | 'unknown'

/**
 * A teacher reads reports only for their own batches. The roster also lists students of
 * their programs in other batches, so the report is not asked for when the student's
 * batch (null for none, undefined while unknown) is not one of the teacher's.
 */
export function reportAccess(batchId: string | null | undefined, myBatchIds: readonly string[]): ReportAccess {
  if (batchId === undefined) return 'unknown'
  return batchId !== null && myBatchIds.includes(batchId) ? 'own' : 'outside'
}

/**
 * The student's year so far, from the Student Reports tool. The request starts as soon as a
 * student is picked, alongside their profile. It waits for the school's settings and is left
 * out when Student Reports is turned off (the report route would refuse it).
 */
export function useStudentYear(studentId: string | null, access: ReportAccess) {
  const { disabled, loading } = useSchoolFeatureState()
  const on = !loading && !disabled?.includes('STUDENT_REPORTS')
  const report = useStudentReport(reportsBase(), on && access === 'own' ? studentId : null, null)
  return { on, access, report }
}
