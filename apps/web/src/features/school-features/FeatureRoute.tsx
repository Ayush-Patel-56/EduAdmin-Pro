import type { ReactNode } from 'react'
import { PowerOff } from 'lucide-react'
import { FEATURES, pageFeatures, pageOn, type Portal } from './catalog'
import { PageSpinner } from '@/features/auth/guards'
import { useSchoolFeatureState } from './useSchoolFeatures'

/**
 * Renders a page only while its tool is on; otherwise says it's turned off and who can change
 * that. A tool's page waits for the school's settings, so a turned-off one never loads (and
 * never fires requests the API would refuse); core pages render straight away.
 */
export function FeatureRoute({ portal, path, children }: { portal: Portal; path: string; children: ReactNode }) {
  const { disabled, loading } = useSchoolFeatureState()
  const features = pageFeatures(portal, path)
  if (features.length > 0 && loading) return <PageSpinner />
  if (pageOn(portal, path, disabled)) return children
  const names = features.map((key) => FEATURES.find((f) => f.key === key)?.label ?? key)
  return <FeatureOff names={names} portal={portal} />
}

export function FeatureOff({ names, portal }: { names: string[]; portal: Portal }) {
  const it = names.length > 1 ? 'them' : 'it'
  return (
    <div className="mx-auto mt-16 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <PowerOff className="mx-auto size-8 text-slate-400" aria-hidden />
      <h1 className="mt-3 text-lg font-bold text-slate-900">{names.join(' and ')} {names.length > 1 ? 'are' : 'is'} turned off</h1>
      <p className="mt-2 text-sm text-slate-500">
        {portal === 'admin'
          ? `This school doesn't use ${it}. The school owner can turn ${it} on from Academic Planning → Schools → Features.`
          : `Your school doesn't use ${it}. Ask your school's admin if you need ${it}.`}
      </p>
    </div>
  )
}
