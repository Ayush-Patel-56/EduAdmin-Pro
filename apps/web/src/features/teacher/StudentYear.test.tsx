import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import type { SchoolFeature } from '@/features/school-features/catalog'
import { StudentYear } from './StudentYear'
import { reportAccess, useStudentYear, type ReportAccess } from './studentYearAccess'

function Harness({ access }: { access: ReportAccess }) {
  return <StudentYear year={useStudentYear('s1', access)} />
}

describe('StudentYear', () => {
  const render = (disabled: SchoolFeature[] | undefined, access: ReportAccess = 'own') =>
    renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/x']}>
          <Routes>
            <Route element={<Outlet context={{ dashboard: disabled && { school: { disabledFeatures: disabled } }, dashboardError: null }} />}>
              <Route path="/x" element={<Harness access={access} />} />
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

  it("shows the own batches note for a student outside the teacher's batches, without asking (#130)", () => {
    expect(render([], 'outside')).toContain('Reports show for students in your own batches.')
  })
})

describe('reportAccess', () => {
  it("is own only for one of the teacher's batches", () => {
    expect(reportAccess('b1', ['b1', 'b2'])).toBe('own')
    expect(reportAccess('b3', ['b1', 'b2'])).toBe('outside')
    expect(reportAccess(null, ['b1'])).toBe('outside')
    expect(reportAccess(undefined, ['b1'])).toBe('unknown')
  })
})
