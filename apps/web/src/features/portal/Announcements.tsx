import { Link } from 'react-router-dom'
import { typeLabel, typeTone } from '@/features/announcements/announcementForm'
import { todayIst } from '@/lib/dates'
import { formatDay } from './format'

/** A dashboard card's line: `date` is the day it is about (YYYY-MM-DD). */
export type Announcement = { id: string; category: string; customCategory: string | null; title: string; date: string; createdAt: string }

type AnnouncementListProps = {
  items: Announcement[]
  /** The footer link to the full page. */
  moreTo?: string
  /** "Manage All" for admins, "View All" for teachers. */
  moreLabel?: string
}

export function AnnouncementList({ items, moreTo, moreLabel = 'View All' }: AnnouncementListProps) {
  const today = todayIst()
  return (
    <>
      <ul className="flex-1 space-y-2">
        {items.length === 0 && <li className="text-xs text-slate-400 italic">No announcements yet.</li>}
        {items.map((a) => (
          <li key={a.id} className="rounded-lg border border-slate-100 p-2.5">
            <div className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
              <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wide uppercase ring-1 ${typeTone(a.category)}`}>
                {typeLabel(a.category, a.customCategory)}
              </span>
              {a.date > today && (
                <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-sky-700 uppercase ring-1 ring-sky-200">Upcoming</span>
              )}
              <time dateTime={a.date} className="ml-auto text-[10px] text-slate-400">
                {formatDay(a.date)}
              </time>
            </div>
            <p className="mt-1.5 text-xs font-semibold text-slate-900">{a.title}</p>
          </li>
        ))}
      </ul>
      {moreTo && (
        <Link
          to={moreTo}
          className="mt-6 block border-t border-slate-100 pt-4 text-center text-sm font-bold text-slate-900 hover:text-brand-600"
        >
          {moreLabel}
        </Link>
      )}
    </>
  )
}
