import { AnnouncementsPage } from '@/features/announcements/AnnouncementsPage'
import { useAdminContext } from './adminContext'

/** Announcements for the admin's active school: post, edit and delete. */
export function AnnouncementsAdminPage() {
  const { schoolId } = useAdminContext()
  return <AnnouncementsPage schoolId={schoolId} />
}
