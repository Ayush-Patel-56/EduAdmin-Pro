import { ApiError } from '@/lib/api'

/** The optional tools a school's owner can turn off. Same names and order as the API's SchoolFeature. */
export type SchoolFeature =
  | 'CURRICULUM'
  | 'RECRUITMENT'
  | 'STUDENT_REPORTS'
  | 'DAILY_REPORTS'
  | 'STUDENT_RATINGS'
  | 'FEES'
  | 'TESTS'
  | 'ATTENDANCE'
  | 'FEEDBACK'
  | 'COUNSELING'
  | 'PTM_NOTES'
  | 'MEETINGS'
  | 'STUDY_MATERIAL'

export type Portal = 'admin' | 'teacher'

type FeatureInfo = {
  key: SchoolFeature
  label: string
  description: string
  /** The pages it owns under /management and /teacher. */
  pages: Record<Portal, string[]>
}

export const FEATURES: FeatureInfo[] = [
  { key: 'CURRICULUM', label: 'Curriculum', description: 'Chapters and concepts for each subject', pages: { admin: ['curriculum'], teacher: [] } },
  { key: 'RECRUITMENT', label: 'Recruitment', description: 'Job openings, candidates, interviews and appraisals', pages: { admin: ['recruitment'], teacher: [] } },
  { key: 'STUDENT_REPORTS', label: 'Student Reports', description: 'Marks, progress reports and the 5-in-1 student report', pages: { admin: ['student-reports'], teacher: ['student-reports'] } },
  { key: 'DAILY_REPORTS', label: 'Daily Reports', description: "Teachers' daily class reports", pages: { admin: [], teacher: [] } },
  { key: 'STUDENT_RATINGS', label: 'Student Ratings', description: "Teachers' daily ratings of their students", pages: { admin: [], teacher: ['daily-ratings'] } },
  { key: 'FEES', label: 'Fee Management', description: 'Fee structures, payments and dues', pages: { admin: ['fee-management'], teacher: [] } },
  { key: 'TESTS', label: 'Tests & Question Bank', description: 'Tests, the question bank and results (Academic Records for teachers)', pages: { admin: ['tests-bank'], teacher: ['tests', 'academic-records'] } },
  { key: 'ATTENDANCE', label: 'Attendance', description: 'Class attendance and the attendance overview', pages: { admin: ['attendance'], teacher: ['attendance'] } },
  { key: 'FEEDBACK', label: 'Feedback', description: 'Feedback between management, teachers and students, and student feedback links', pages: { admin: ['feedback'], teacher: ['feedback'] } },
  { key: 'COUNSELING', label: 'Counseling', description: 'Counseling sessions and logs', pages: { admin: ['counseling'], teacher: ['counseling-log'] } },
  { key: 'PTM_NOTES', label: 'PTM Notes', description: 'Parent-teacher meeting notes', pages: { admin: ['ptm-notes'], teacher: ['ptm-notes'] } },
  { key: 'MEETINGS', label: 'Meetings', description: 'Staff meetings, agendas and minutes', pages: { admin: ['meetings'], teacher: [] } },
  { key: 'STUDY_MATERIAL', label: 'Study Material & Assignments', description: "Teachers' study material and assignments", pages: { admin: [], teacher: ['courses', 'assignments'] } },
]

export const featureLabel = (key: SchoolFeature) => FEATURES.find((f) => f.key === key)?.label ?? key

/**
 * Pages shared by two tools: the Daily Reports page also has the Student Progress Reports tab,
 * so it stays while either tool is on, and shows only the tabs that are.
 */
const SHARED_PAGES: Record<Portal, Record<string, SchoolFeature[]>> = {
  admin: { 'daily-reports': ['DAILY_REPORTS', 'STUDENT_REPORTS'] },
  teacher: { 'daily-report': ['DAILY_REPORTS', 'STUDENT_REPORTS'] },
}

/** The tools a page belongs to; empty for core pages, which are always on. */
export function pageFeatures(portal: Portal, path: string): SchoolFeature[] {
  return SHARED_PAGES[portal][path] ?? FEATURES.filter((f) => f.pages[portal].includes(path)).map((f) => f.key)
}

/** A page is reachable while any tool it belongs to is on. */
export function pageOn(portal: Portal, path: string, disabled: readonly SchoolFeature[] | undefined): boolean {
  const features = pageFeatures(portal, path)
  return features.length === 0 || features.some((f) => !disabled?.includes(f))
}

/** Sidebar and search entries without the pages of turned-off tools. */
export function visibleNav<T extends { path: string }>(items: T[], portal: Portal, disabled: readonly SchoolFeature[] | undefined): T[] {
  return disabled?.length ? items.filter((n) => pageOn(portal, n.path, disabled)) : items
}

/** The API's answer for a tool the school has turned off (since the page was loaded). */
export const isFeatureDisabled = (err: unknown): err is ApiError => err instanceof ApiError && err.code === 'FEATURE_DISABLED'
