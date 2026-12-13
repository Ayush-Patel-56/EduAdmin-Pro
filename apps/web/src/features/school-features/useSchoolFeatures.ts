import { useOutletContext } from 'react-router-dom'
import type { SchoolFeature } from './catalog'

/** Both portal layouts pass their dashboard down, and its school says which tools are off. */
type WithSchool =
  | {
      dashboard?: { school?: { disabledFeatures?: SchoolFeature[] } | null }
      dashboardError?: Error | null
    }
  | undefined

/**
 * What the current school has turned off. `loading` while the dashboard that says so is on
 * its way; if it fails to load, everything counts as on and the API still refuses what's off.
 */
export function useSchoolFeatureState(): { disabled: SchoolFeature[] | undefined; loading: boolean } {
  const context = useOutletContext<WithSchool>()
  return {
    disabled: context?.dashboard?.school?.disabledFeatures,
    loading: !!context && !context.dashboard && !context.dashboardError,
  }
}

/** What the current school has turned off; undefined until the dashboard has loaded. */
export function useDisabledFeatures(): SchoolFeature[] | undefined {
  return useSchoolFeatureState().disabled
}

/** Whether a tool is on at the current school. On while still loading: the API enforces it anyway. */
export function useFeatureOn(feature: SchoolFeature): boolean {
  return !useDisabledFeatures()?.includes(feature)
}
