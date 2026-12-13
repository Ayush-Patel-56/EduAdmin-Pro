import { useState, type FormEvent } from 'react'
import { api } from '@/lib/api'
import { todayIst } from '@/lib/dates'
import { Dialog } from '@/components/ui/Dialog'
import { FileField, type AttachedFile } from '@/components/ui/FileField'
import { ErrorBanner, Field } from '@/components/ui/form'
import { btnPrimary, btnSecondary, inputClass, textareaClass } from '@/components/ui/formStyles'
import { Select } from '@/components/ui/Select'
import {
  ANNOUNCEMENT_TYPES,
  BODY_MAX,
  CUSTOM_TYPE_MAX,
  TITLE_MAX,
  announcementPayload,
  validateAnnouncement,
  type AnnouncementErrors,
  type AnnouncementForm,
} from './announcementForm'
import type { Announcement } from './api'

type Props = {
  schoolId: string
  /** The one being edited; a new announcement when absent. */
  editing?: Announcement
  onSaved: () => Promise<unknown>
  onClose: () => void
}

/** New Announcement / Edit Announcement: the day, a type (or the admin's own), title, message and an optional PDF or image. */
export function AnnouncementDialog({ schoolId, editing, onSaved, onClose }: Props) {
  const [form, setForm] = useState<AnnouncementForm>(() => ({
    date: editing?.date ?? todayIst(),
    category: editing?.category ?? 'GENERAL',
    customCategory: editing?.customCategory ?? '',
    title: editing?.title ?? '',
    body: editing?.body ?? '',
    fileId: editing?.attachment?.id ?? null,
  }))
  const [file, setFile] = useState<AttachedFile | null>(
    editing?.attachment ? { id: editing.attachment.id, name: editing.attachment.name, size: editing.attachment.size, url: editing.attachment.url } : null,
  )
  const [errors, setErrors] = useState<AnnouncementErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const set = <K extends keyof AnnouncementForm>(key: K, value: AnnouncementForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const problems = validateAnnouncement(form)
    setErrors(problems)
    if (Object.keys(problems).length) return
    setSaving(true)
    setError(null)
    try {
      const path = `/schools/${schoolId}/announcements${editing ? `/${editing.id}` : ''}`
      await api(path, { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(announcementPayload(form)) })
      await onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the announcement')
      setSaving(false)
    }
  }

  return (
    <Dialog title={editing ? 'Edit Announcement' : 'New Announcement'} description="Every teacher of the school sees it on their dashboard and Announcements page." onClose={onClose} widthClass="max-w-xl">
      <form onSubmit={submit} noValidate>
        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-6 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="an-date" label="Announcement date *" error={errors.date}>
              <input id="an-date" type="date" value={form.date} onChange={(e) => set('date', e.target.value)} className={inputClass(!!errors.date)} />
            </Field>
            <Field id="an-type" label="Type *" error={errors.category}>
              <Select id="an-type" value={form.category} options={ANNOUNCEMENT_TYPES} onChange={(v) => set('category', v as AnnouncementForm['category'])} placeholder="Select type" />
            </Field>
          </div>
          {form.category === 'CUSTOM' && (
            <Field id="an-custom" label="Custom type *" error={errors.customCategory} hint="Your own type, e.g. Sports Day or Fee Reminder">
              <input
                id="an-custom"
                value={form.customCategory}
                onChange={(e) => set('customCategory', e.target.value)}
                maxLength={CUSTOM_TYPE_MAX}
                placeholder="e.g. Sports Day"
                className={inputClass(!!errors.customCategory)}
              />
            </Field>
          )}
          <Field id="an-title" label="Title *" error={errors.title}>
            <input
              id="an-title"
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              maxLength={TITLE_MAX}
              placeholder="e.g. School closed for Diwali"
              className={inputClass(!!errors.title)}
            />
          </Field>
          <Field id="an-body" label="Announcement *" error={errors.body} hint={`${form.body.length}/${BODY_MAX}`}>
            <textarea
              id="an-body"
              value={form.body}
              onChange={(e) => set('body', e.target.value)}
              rows={6}
              maxLength={BODY_MAX}
              placeholder="Write the announcement…"
              className={textareaClass(!!errors.body)}
            />
          </Field>
          <div>
            <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Attachment (optional)</p>
            <FileField
              schoolId={schoolId}
              purpose="ANNOUNCEMENT_ATTACHMENT"
              value={file}
              onChange={(f) => {
                setFile(f)
                set('fileId', f?.id ?? null)
              }}
              onError={setError}
              onBusy={setUploading}
              title="Attach a PDF or image"
              hint="PDF, JPG, PNG or WebP, up to 10 MB"
            />
          </div>
          <ErrorBanner message={error} />
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className={btnSecondary}>
            Cancel
          </button>
          <button type="submit" disabled={saving || uploading} className={btnPrimary}>
            {saving ? 'Saving…' : uploading ? 'Uploading…' : editing ? 'Save Changes' : 'Post Announcement'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
