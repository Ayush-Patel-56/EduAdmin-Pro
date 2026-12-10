/** Announcement types, labels and the form's checks; they mirror the API's rules (announcements.dto.ts). */

export type AnnouncementType = 'GENERAL' | 'HOLIDAY' | 'MEETING' | 'EXAM' | 'EVENT' | 'ACADEMIC' | 'URGENT' | 'CUSTOM'

export const ANNOUNCEMENT_TYPES: { value: AnnouncementType; label: string }[] = [
  { value: 'GENERAL', label: 'General' },
  { value: 'HOLIDAY', label: 'Holiday' },
  { value: 'MEETING', label: 'Meeting' },
  { value: 'EXAM', label: 'Exam' },
  { value: 'EVENT', label: 'Event' },
  { value: 'ACADEMIC', label: 'Academic' },
  { value: 'URGENT', label: 'Urgent' },
  { value: 'CUSTOM', label: 'Custom…' },
]

export const TITLE_MAX = 150
export const BODY_MAX = 5000
export const CUSTOM_TYPE_MAX = 40

/** What a type is called on a card: the admin's own label for a custom one. */
export function typeLabel(category: string, customCategory?: string | null): string {
  if (category === 'CUSTOM') return customCategory?.trim() || 'Custom'
  return ANNOUNCEMENT_TYPES.find((t) => t.value === category)?.label ?? category
}

/** The pill colours of each type. */
export function typeTone(category: string): string {
  switch (category) {
    case 'HOLIDAY':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    case 'MEETING':
      return 'bg-sky-50 text-sky-700 ring-sky-200'
    case 'EXAM':
      return 'bg-violet-50 text-violet-700 ring-violet-200'
    case 'EVENT':
      return 'bg-amber-50 text-amber-700 ring-amber-200'
    case 'ACADEMIC':
      return 'bg-indigo-50 text-indigo-700 ring-indigo-200'
    case 'URGENT':
      return 'bg-red-50 text-red-700 ring-red-200'
    case 'CUSTOM':
      return 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200'
    default:
      return 'bg-slate-100 text-slate-700 ring-slate-200'
  }
}

export type AnnouncementForm = {
  date: string
  category: AnnouncementType | ''
  customCategory: string
  title: string
  body: string
  fileId: string | null
}

export type AnnouncementErrors = Partial<Record<'date' | 'category' | 'customCategory' | 'title' | 'body', string>>

/** Problems with the form, in the order the fields appear; empty when it can be saved. */
export function validateAnnouncement(f: AnnouncementForm): AnnouncementErrors {
  const errors: AnnouncementErrors = {}
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) errors.date = 'Pick the announcement date'
  if (!f.category) errors.category = 'Select the type of announcement'
  else if (f.category === 'CUSTOM') {
    const custom = f.customCategory.trim()
    if (!custom) errors.customCategory = 'Enter the custom type'
    else if (custom.length > CUSTOM_TYPE_MAX) errors.customCategory = `Keep the custom type under ${CUSTOM_TYPE_MAX} characters`
  }
  const title = f.title.trim()
  if (!title) errors.title = 'Title is required'
  else if (title.length > TITLE_MAX) errors.title = `Keep the title under ${TITLE_MAX} characters`
  const body = f.body.trim()
  if (!body) errors.body = 'Write the announcement'
  else if (body.length > BODY_MAX) errors.body = `Keep the announcement under ${BODY_MAX} characters`
  return errors
}

/** The request body: a custom label only with the custom type. */
export function announcementPayload(f: AnnouncementForm) {
  return {
    date: f.date,
    category: f.category,
    customCategory: f.category === 'CUSTOM' ? f.customCategory.trim() : null,
    title: f.title.trim(),
    body: f.body.trim(),
    fileId: f.fileId,
  }
}

/** Images show as a picture on the card; anything else (a PDF) as a link. */
export const isImage = (contentType: string) => contentType.startsWith('image/')
