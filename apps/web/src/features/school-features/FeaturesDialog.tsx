import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Dialog } from '@/components/ui/Dialog'
import { ErrorBanner } from '@/components/ui/form'
import { btnPrimary, btnSecondary } from '@/components/ui/formStyles'
import { ScrollFade } from '@/components/ui/ScrollFade'
import { ApiError } from '@/lib/api'
import { saveSchoolFeatures } from './api'
import { FEATURES, type SchoolFeature } from './catalog'

type Props = {
  school: { id: string; name: string; isOwner: boolean; disabledFeatures: SchoolFeature[] }
  onClose: () => void
}

/** Which optional tools the school uses. Everyone in the school sees the result; only the owner can change it. */
export function FeaturesDialog({ school, onClose }: Props) {
  const queryClient = useQueryClient()
  const [off, setOff] = useState<Set<SchoolFeature>>(() => new Set(school.disabledFeatures))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const readOnly = !school.isOwner
  const changed = off.size !== school.disabledFeatures.length || school.disabledFeatures.some((f) => !off.has(f))

  function toggle(key: SchoolFeature, on: boolean) {
    setOff((prev) => {
      const next = new Set(prev)
      if (on) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      await saveSchoolFeatures(school.id, FEATURES.map((f) => f.key).filter((k) => off.has(k)))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-schools'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard', school.id] }),
        // Recruitment lists every school the admin runs; this one may have just left or joined it.
        queryClient.invalidateQueries({ queryKey: ['recruitment'] }),
      ])
      onClose()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reach the server')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      title="Features"
      description={`Choose the tools ${school.name} uses. A tool that's off disappears for every admin and teacher of the school; nothing is deleted, and turning it back on brings everything back.`}
      onClose={onClose}
      widthClass="max-w-xl"
    >
      <div className="px-6 py-5">
        {readOnly && <p className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">Only the school owner can change these.</p>}
        <p className="mb-2 text-xs text-slate-500">Always on: Dashboard, Academic Planning, Students, Teacher Portal, Calendar and Announcements.</p>
        <ScrollFade axis="y" outerClassName="overflow-hidden rounded-xl border border-slate-200" className="max-h-[55vh]">
          <ul className="divide-y divide-slate-100">
            {FEATURES.map((f) => {
              const on = !off.has(f.key)
              return (
                <li key={f.key} className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <span>
                    <span className="block text-sm font-medium text-slate-900">{f.label}</span>
                    <span className="block text-xs text-slate-500">{f.description}</span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={f.label}
                    disabled={readOnly || saving}
                    onClick={() => toggle(f.key, !on)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-60 ${on ? 'bg-indigo-600' : 'bg-slate-300'}`}
                  >
                    <span className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
                  </button>
                </li>
              )
            })}
          </ul>
        </ScrollFade>
        <ErrorBanner message={error ?? undefined} />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnSecondary}>
            {readOnly ? 'Close' : 'Cancel'}
          </button>
          {!readOnly && (
            <button type="button" onClick={save} disabled={!changed || saving} className={btnPrimary}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          )}
        </div>
      </div>
    </Dialog>
  )
}
