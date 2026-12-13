import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { SpecialClassType } from '@/features/schedule/api'
import type { Announcement } from '@/features/portal/Announcements'
import type { SchoolFeature } from '@/features/school-features/catalog'

export type MouStatus = 'NOT_SET' | 'UPCOMING' | 'ACTIVE' | 'EXPIRED'

export type Dashboard = {
  school: {
    id: string
    name: string
    inviteCode: string
    adminInviteCode: string
    board: string
    classes: string[]
    classesLabel: string
    /** 1-12: the month the academic year starts (April by default). */
    academicYearStartMonth: number
    mouStartDate: string | null
    mouEndDate: string | null
    mouStatus: MouStatus
    /** Optional tools the school has turned off. */
    disabledFeatures: SchoolFeature[]
  }
  programs: { id: string; name: string }[]
  announcements: Announcement[]
  todaySchedule: {
    id: string
    time: string
    className: string
    /** Set for a special class (Extra, Doubt, …); null for a weekly slot. */
    type: SpecialClassType | null
    batch: string
    teacher: string
    room: string
  }[]
}

export const dashboardQueryKey = (schoolId: string) => ['dashboard', schoolId] as const

/** `fresh`: fetch again whenever the caller mounts (the dashboard page, so today's classes are current). */
export function useDashboard(schoolId: string, fresh = false) {
  return useQuery({
    queryKey: dashboardQueryKey(schoolId),
    queryFn: () => api<Dashboard>(`/schools/${schoolId}/dashboard`),
    ...(fresh && { refetchOnMount: 'always' as const }),
  })
}
