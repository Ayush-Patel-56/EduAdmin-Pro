import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import type { SchoolFeature } from '@/features/school-features/catalog'
import { StudentYear } from './StudentYear'

describe('StudentYear', () => {
  const render = (disabled: SchoolFeature[] | undefined) =>
    renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/x']}>
          <Routes>
            <Route element={<Outlet context={{ dashboard: disabled && { school: { disabledFeatures: disabled } }, dashboardError: null }} />}>
              <Route path="/x" element={<StudentYear studentId="s1" />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

  it("loads the student's report while Student Reports is on", () => {
    expect(render([])).toContain('Loading')
    expect(render(['COUNSELING'])).toContain('Loading')
  })

  it('is left out when the school has Student Reports turned off, so the refused report is never asked for', () => {
    expect(render(['STUDENT_REPORTS'])).toBe('')
  })

  it("waits for the school's settings before asking", () => {
    expect(render(undefined)).toBe('')
  })
})
