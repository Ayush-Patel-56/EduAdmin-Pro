import { useSearchParams } from 'react-router-dom'
import { SyllabusTracker } from '@/features/academic/SyllabusTracker'
import { useAdminContext } from '../adminContext'
import { BatchesTab } from './BatchesTab'
import { FacultyTab } from './FacultyTab'
import { ProgramsTab } from './ProgramsTab'
import { PromotionTab } from './PromotionTab'
import { SchoolsTab } from './SchoolsTab'
import { ScrollFade } from '@/components/ui/ScrollFade'

const TABS = [
  { id: 'schools', label: 'Schools' },
  { id: 'programs', label: 'Programs' },
  { id: 'batches', label: 'Batches' },
  { id: 'syllabus', label: 'Syllabus Tracker' },
  { id: 'faculty', label: 'Faculty' },
  { id: 'promotion', label: 'Promotion' },
] as const

type TabId = (typeof TABS)[number]['id']

export function AcademicPlanningPage() {
  const { me, schoolId, structure, filters, dashboard } = useAdminContext()
  const [params, setParams] = useSearchParams()
  const tab: TabId = TABS.some((t) => t.id === params.get('tab')) ? (params.get('tab') as TabId) : 'schools'
  const schoolName = me.memberships.find((m) => m.schoolId === schoolId)?.schoolName ?? ''

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900 sm:text-[26px]">Academic Planning</h1>
      <p className="mt-1 text-sm text-slate-500">Manage programs, batches, subjects, and syllabus coverage across the institution</p>

      <ScrollFade role="tablist" aria-label="Academic planning sections" outerClassName="mt-6" fade="from-slate-50" className="flex gap-6 overflow-y-hidden border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setParams({ tab: t.id }, { replace: true })}
            className={`-mb-px shrink-0 border-b-2 pb-3 text-sm font-semibold transition ${
              tab === t.id ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </ScrollFade>

      <div role="tabpanel" className="mt-6">
        {tab === 'schools' && <SchoolsTab />}
        {tab === 'programs' && <ProgramsTab />}
        {tab === 'batches' && <BatchesTab />}
        {tab === 'syllabus' && (
          <SyllabusTracker
            source={{ kind: 'admin', schoolId }}
            structure={structure}
            filters={filters}
            schoolName={schoolName}
            manageBatchesTo="?tab=batches"
            academicYearStartMonth={dashboard?.school.academicYearStartMonth}
          />
        )}
        {tab === 'faculty' && <FacultyTab />}
        {tab === 'promotion' && <PromotionTab />}
      </div>
    </>
  )
}
