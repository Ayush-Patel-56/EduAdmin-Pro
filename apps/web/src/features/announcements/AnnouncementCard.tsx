import type { ReactNode } from 'react'
import { CalendarDays, FileText } from 'lucide-react'
import { formatSize } from '@/lib/upload'
import { formatDay } from '@/features/portal/format'
import { isImage, typeLabel, typeTone } from './announcementForm'
import type { Announcement } from './api'

/** One announcement: its type and day, the message, and its PDF or image if it has one. */
export function AnnouncementCard({ announcement: a, actions }: { announcement: Announcement; actions?: ReactNode }) {
  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase ring-1 ${typeTone(a.category)}`}>
          {typeLabel(a.category, a.customCategory)}
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <CalendarDays className="size-3.5" aria-hidden />
          <time dateTime={a.date}>{formatDay(a.date)}</time>
        </span>
        {actions && <div className="ml-auto flex items-center gap-1">{actions}</div>}
      </div>
      <h2 className="mt-3 text-base font-bold text-slate-900">{a.title}</h2>
      {a.body && <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-slate-600">{a.body}</p>}
      {a.attachment &&
        (a.attachment.url && isImage(a.attachment.contentType) ? (
          <a href={a.attachment.url} target="_blank" rel="noreferrer" className="mt-4 block w-fit">
            <img
              src={a.attachment.url}
              alt={a.attachment.name}
              loading="lazy"
              className="max-h-72 rounded-xl border border-slate-200 object-contain"
            />
          </a>
        ) : (
          <a
            href={a.attachment.url ?? undefined}
            target="_blank"
            rel="noreferrer"
            aria-disabled={!a.attachment.url}
            className="mt-4 inline-flex max-w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm hover:bg-slate-100"
          >
            <FileText className="size-4 shrink-0 text-red-500" aria-hidden />
            <span className="truncate font-semibold text-slate-800">{a.attachment.name}</span>
            <span className="shrink-0 text-xs text-slate-500">{formatSize(a.attachment.size)}</span>
          </a>
        ))}
      {a.createdBy && <p className="mt-3 text-[11px] text-slate-400">Posted by {a.createdBy}</p>}
    </li>
  )
}
