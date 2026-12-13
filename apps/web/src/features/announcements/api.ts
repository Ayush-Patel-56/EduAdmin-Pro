import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { AnnouncementType } from './announcementForm'

export type Announcement = {
  id: string
  category: AnnouncementType
  customCategory: string | null
  /** The day it is about, YYYY-MM-DD. */
  date: string
  title: string
  body: string | null
  attachment: { id: string; name: string; contentType: string; size: number; url: string | null } | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export type AnnouncementPage = { items: Announcement[]; total: number; page: number; pageSize: number }

/** Where the list comes from: an admin's school, or the signed-in teacher's own school. */
export const announcementsPath = (schoolId: string | null) => (schoolId ? `/schools/${schoolId}/announcements` : '/teacher/announcements')

export function useAnnouncements(schoolId: string | null, f: { category: string; page: number }) {
  const params = new URLSearchParams()
  if (f.category) params.set('category', f.category)
  if (f.page > 1) params.set('page', String(f.page))
  const query = params.toString()
  return useQuery({
    queryKey: ['announcements', schoolId ?? 'teacher', f],
    queryFn: () => api<AnnouncementPage>(`${announcementsPath(schoolId)}${query ? `?${query}` : ''}`),
    placeholderData: keepPreviousData,
  })
}

/** After a change: the list and both dashboards' Announcements card. */
export function useInvalidateAnnouncements() {
  const client = useQueryClient()
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ['announcements'] }),
      client.invalidateQueries({ queryKey: ['dashboard'] }),
      client.invalidateQueries({ queryKey: ['teacher-dashboard'] }),
    ])
}
