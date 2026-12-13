import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import App from './App.tsx'
import { setUnauthorizedHandler } from './lib/api'
import { meQueryKey } from './features/auth/session'
import { isFeatureDisabled } from './features/school-features/catalog'

// A tool turned off while this page was open: reload the dashboards, which say what's off,
// so its pages leave the sidebar. The failing request still shows its own message.
const onError = (err: unknown) => {
  if (!isFeatureDisabled(err)) return
  void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  void queryClient.invalidateQueries({ queryKey: ['teacher-dashboard'] })
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: false },
  },
})

// Session expired mid-use: drop every cached school/portal response, then
// re-check the session. The guards see the 401 from /auth/me and send the
// user to /login.
setUnauthorizedHandler(() => {
  queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== meQueryKey[0] })
  void queryClient.resetQueries({ queryKey: meQueryKey })
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
