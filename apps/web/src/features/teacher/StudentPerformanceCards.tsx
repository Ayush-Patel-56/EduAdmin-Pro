import type { ReactNode } from 'react'
import { CalendarCheck, Loader2 } from 'lucide-react'
import { ErrorBanner } from '@/components/ui/form'
import { formatDay } from '@/features/portal/format'
import { num, pct, type StudentReport } from '@/features/student-reports/api'
import { GradePill } from '@/features/student-reports/ui'
import { studentSnapshot } from './studentSnapshot'

/** A white card with an optional heading, shared by the teacher's student pages. */
export function Card({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-6 shadow-sm ${className ?? ''}`}>
      {title && <h2 className="mb-4 text-sm font-bold text-slate-900">{title}</h2>}
      {children}
    </div>
  )
}

/** The student's year so far, from their 5-in-1 report: overall %, attendance and latest tests. */
export function StudentPerformanceCards({
  report,
  loading,
  error,
  outsideBatches = false,
}: {
  report: StudentReport | undefined
  loading: boolean
  error: string | null
  /** The student is in one of the teacher's programs but not their batches: their report isn't the teacher's to read. */
  outsideBatches?: boolean
}) {
  if (outsideBatches) return <p className="text-sm text-slate-500 italic">Reports show for students in your own batches.</p>
  if (error) return <ErrorBanner message={error} />
  if (!report) {
    return loading ? (
      <div className="flex justify-center py-10">
        <Loader2 className="size-5 animate-spin text-slate-300" aria-label="Loading" />
      </div>
    ) : null
  }
  const { performance, attendance, recentTests } = studentSnapshot(report)
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card title="Current Performance Average">
        {performance ? (
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-slate-900 tabular-nums">{pct(performance.percent, 2)}</span>
            <GradePill grade={performance.grade} />
            <span className="text-xs text-slate-500">
              {performance.note ?? `over ${count(performance.testsTaken, 'test', 'tests')}`}
            </span>
          </div>
        ) : (
          <p className="text-sm text-slate-500 italic">No test results or term marks this academic year yet.</p>
        )}
        <div className="mt-5 flex items-center gap-4 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full border-4 border-emerald-100 text-sm font-bold text-emerald-700">
            {attendance ? pct(attendance.rate, 0) : <CalendarCheck className="size-5 text-slate-400" />}
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900">Attendance</p>
            {!attendance ? (
              <p className="text-xs text-slate-500">No attendance marked this academic year yet.</p>
            ) : attendance.classes > 0 ? (
              <p className="text-xs text-slate-600">
                {attendance.present} present · {attendance.late} late · {attendance.absent} absent
                {attendance.excused > 0 && ` · ${attendance.excused} excused`} of {count(attendance.classes, 'class', 'classes')}
              </p>
            ) : (
              <p className="text-xs text-slate-600">{attendance.note}</p>
            )}
          </div>
        </div>
      </Card>
      <Card title="Recent Tests">
        {recentTests.length === 0 ? (
          <p className="text-center text-sm text-slate-500">No tests this academic year yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentTests.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-slate-800">{t.title}</span>
                  <span className="text-xs text-slate-500">
                    {t.subject} · {formatDay(t.date)}
                  </span>
                </span>
                {t.present ? (
                  <span className="flex shrink-0 items-center gap-2 tabular-nums">
                    <span className="text-slate-700">
                      {num(t.marks)} / {t.totalMarks}
                    </span>
                    <GradePill grade={t.grade} />
                  </span>
                ) : (
                  <span className="shrink-0 text-xs font-semibold text-rose-600">Absent</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
