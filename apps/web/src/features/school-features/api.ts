import { api } from '@/lib/api'
import type { SchoolFeature } from './catalog'

export const saveSchoolFeatures = (schoolId: string, disabled: SchoolFeature[]) =>
  api<{ disabled: SchoolFeature[] }>(`/schools/${schoolId}/features`, { method: 'PUT', body: JSON.stringify({ disabled }) })
