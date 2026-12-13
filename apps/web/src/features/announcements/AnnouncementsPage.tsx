import { useState } from 'react'
import { ChevronLeft, ChevronRight, Loader2, Megaphone, Pencil, Plus, Trash2 } from 'lucide-react'
import { api } from '@/lib/api'
import { ConfirmDialog, ErrorBanner } from '@/components/ui/form'
import { btnPrimary } from '@/components/ui/formStyles'
import { Select } from '@/components/ui/Select'
import { AnnouncementCard } from './AnnouncementCard'
import { AnnouncementDialog } from './AnnouncementDialog'
import { ANNOUNCEMENT_TYPES, typeLabel } from './announcementForm'
import { useAnnouncements, useInvalidateAnnouncements, type Announcement } from './api'

const TYPE_FILTER = [{ value: '', label: 'All types' }, ...ANNOUNCEMENT_TYPES.map((t) => ({ value: t.value, label: t.value === 'CUSTOM' ? 'Custom' : t.label }))]

/**
 * The school's announcements. Admins (schoolId given) post, edit and delete
 * them; teachers (no schoolId: their own school) read them.
 */
export function AnnouncementsPage({ schoolId }: { schoolId: string | null }) {
  const canManage = schoolId !== null
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)
  const list = useAnnouncements(schoolId, { category, page })
  const invalidate = useInvalidateAnnouncements()
  const [editing, setEditing] = useState<Announcement | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Announcement | null>(null)
  const data = list.data
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-slate-900 sm:text-[26px]">Announcements</h1>
          <p className="mt-1 text-sm text-slate-500">
            {canManage ? 'Post holidays, meetings, exams and notices for every teacher of the school.' : 'Notices from your school’s administration.'}
          </p>
        </div>
        {canManage && (
          <button type="button" onClick={() => setEditing('new')} className={`${btnPrimary} inline-flex shrink-0 items-center gap-2 self-start`}>
            <Plus className="size-4" /> New Announcement
          </button>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="sm:w-56">
          <Select
            id="an-filter"
            value={category}
            options={TYPE_FILTER}
            onChange={(v) => {
              setCategory(v)
              setPage(1)
            }}
            placeholder="All types"
          />
        </div>
        <span className="px-1 text-xs font-semibold text-slate-500 sm:ml-auto">Total: {data?.total ?? '–'}</span>
      </div>

      {list.error && (
        <div className="mt-4">
          <ErrorBanner message={list.error.message} />
        </div>
      )}
      {!data && !list.error ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-slate-300" aria-label="Loading" />
        </div>
      ) : data && data.items.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
          <Megaphone className="size-8 text-slate-300" aria-hidden />
          <p className="mt-3 text-sm text-slate-500">
            {category
              ? `No ${typeLabel(category).toLowerCase()} announcements.`
              : canManage
                ? 'No announcements yet. Post one with New Announcement.'
                : 'No announcements yet.'}
          </p>
        </div>
      ) : (
        data && (
          <>
            <ul className="mt-6 space-y-4">
              {data.items.map((a) => (
                <AnnouncementCard
                  key={a.id}
                  announcement={a}
                  actions={
                    canManage && (
                      <>
                        <button type="button" onClick={() => setEditing(a)} aria-label={`Edit ${a.title}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                          <Pencil className="size-4" />
                        </button>
                        <button type="button" onClick={() => setDeleting(a)} aria-label={`Delete ${a.title}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600">
                          <Trash2 className="size-4" />
                        </button>
                      </>
                    )
                  }
                />
              ))}
            </ul>
            {pages > 1 && (
              <div className="mt-5 flex items-center justify-center gap-3 text-sm text-slate-600">
                <button type="button" onClick={() => setPage((p) => p - 1)} disabled={page <= 1} aria-label="Previous page" className="rounded-lg border border-slate-200 bg-white p-2 disabled:opacity-40">
                  <ChevronLeft className="size-4" />
                </button>
                <span>
                  Page {page} of {pages}
                </span>
                <button type="button" onClick={() => setPage((p) => p + 1)} disabled={page >= pages} aria-label="Next page" className="rounded-lg border border-slate-200 bg-white p-2 disabled:opacity-40">
                  <ChevronRight className="size-4" />
                </button>
              </div>
            )}
          </>
        )
      )}

      {canManage && editing && (
        <AnnouncementDialog schoolId={schoolId} editing={editing === 'new' ? undefined : editing} onSaved={invalidate} onClose={() => setEditing(null)} />
      )}
      {canManage && deleting && (
        <ConfirmDialog
          title="Delete announcement?"
          message={
            <p>
              “{deleting.title}” is removed for every teacher{deleting.attachment ? ', with its attachment' : ''}. This can’t be undone.
            </p>
          }
          confirmLabel="Delete"
          onConfirm={async () => {
            await api(`/schools/${schoolId}/announcements/${deleting.id}`, { method: 'DELETE' })
            await invalidate()
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  )
}
