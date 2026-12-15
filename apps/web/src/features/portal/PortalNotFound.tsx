import { Link } from 'react-router-dom'
import { SearchX } from 'lucide-react'
import { btnPrimary } from '@/components/ui/formStyles'

/** An unknown address inside a portal: said inside the portal's own shell, with a way back to its home. */
export function PortalNotFound({ home }: { home: '/management' | '/teacher' }) {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <SearchX className="mx-auto size-8 text-slate-400" aria-hidden />
      <h1 className="mt-3 text-lg font-bold text-slate-900">Page not found</h1>
      <p className="mt-2 text-sm text-slate-500">This page doesn't exist or has moved. Pick a page from the menu, or go back to the dashboard.</p>
      <Link to={home} className={`${btnPrimary} mt-5`}>
        Go to Dashboard
      </Link>
    </div>
  )
}
