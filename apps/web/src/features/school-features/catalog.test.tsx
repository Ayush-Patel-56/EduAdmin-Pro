import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/lib/api'
import { adminExtraSections, adminNav } from '@/features/admin/nav'
import { teacherExtraSections, teacherNav } from '@/features/teacher/nav'
import { FEATURES, isFeatureDisabled, pageFeatures, pageOn, visibleNav, type Portal, type SchoolFeature } from './catalog'
import { FeatureRoute } from './FeatureRoute'

const pages: Record<Portal, string[]> = {
  admin: [...adminNav, ...adminExtraSections].map((n) => n.path).filter(Boolean),
  teacher: [...teacherNav, ...teacherExtraSections].map((n) => n.path).filter(Boolean),
}
// Pages every school has; anything else in the sidebar must belong to a tool.
const core: Record<Portal, string[]> = {
  admin: ['academic-planning', 'students', 'teacher-portal', 'calendar', 'announcements', 'schedule'],
  teacher: ['schedule', 'academic-planning', 'students', 'profile', 'announcements'],
}

describe('feature catalog', () => {
  it("matches the API's SchoolFeature enum, in its order", () => {
    expect(FEATURES.map((f) => f.key)).toEqual([
      'CURRICULUM', 'RECRUITMENT', 'STUDENT_REPORTS', 'DAILY_REPORTS', 'STUDENT_RATINGS', 'FEES', 'TESTS',
      'ATTENDANCE', 'FEEDBACK', 'COUNSELING', 'PTM_NOTES', 'MEETINGS', 'STUDY_MATERIAL',
    ])
  })

  it.each(['admin', 'teacher'] as const)('every %s page is either core or belongs to a tool, and every tool page exists', (portal) => {
    for (const path of pages[portal]) {
      if (!core[portal].includes(path)) expect(pageFeatures(portal, path), path).not.toEqual([])
    }
    for (const f of FEATURES) for (const path of f.pages[portal]) expect(pages[portal], `${f.key}: ${path}`).toContain(path)
  })

  it('every tool has a page somewhere', () => {
    for (const f of FEATURES) {
      const owned = (['admin', 'teacher'] as const).some((p) => pages[p].some((path) => pageFeatures(p, path).includes(f.key)))
      expect(owned, f.key).toBe(true)
    }
  })

  it('hides the pages of turned-off tools and keeps the rest', () => {
    const shown = visibleNav(adminNav, 'admin', ['FEES', 'RECRUITMENT']).map((n) => n.path)
    expect(shown).not.toContain('fee-management')
    expect(shown).not.toContain('recruitment')
    expect(shown).toEqual(adminNav.map((n) => n.path).filter((p) => p !== 'fee-management' && p !== 'recruitment'))
    expect(visibleNav(teacherNav, 'teacher', ['STUDY_MATERIAL']).map((n) => n.path)).not.toContain('courses')
    expect(visibleNav(teacherExtraSections, 'teacher', ['STUDY_MATERIAL']).map((n) => n.path)).not.toContain('assignments')
    expect(visibleNav(adminNav, 'admin', undefined)).toBe(adminNav)
  })

  it('keeps Daily Reports while either Daily Reports or Student Reports is on', () => {
    for (const [portal, path] of [['admin', 'daily-reports'], ['teacher', 'daily-report']] as const) {
      expect(pageOn(portal, path, ['DAILY_REPORTS'])).toBe(true)
      expect(pageOn(portal, path, ['STUDENT_REPORTS'])).toBe(true)
      expect(pageOn(portal, path, ['DAILY_REPORTS', 'STUDENT_REPORTS'])).toBe(false)
    }
  })

  it("recognises the API's turned-off answer", () => {
    expect(isFeatureDisabled(new ApiError(403, 'Fee Management is turned off for this school', 'FEATURE_DISABLED'))).toBe(true)
    expect(isFeatureDisabled(new ApiError(403, 'Only the school owner can do this'))).toBe(false)
    expect(isFeatureDisabled(new Error('x'))).toBe(false)
  })
})

describe('FeatureRoute', () => {
  const render = (portal: Portal, path: string, disabled: SchoolFeature[] | undefined, dashboardError: Error | null = null) =>
    renderToStaticMarkup(
      <MemoryRouter initialEntries={['/x']}>
        <Routes>
          <Route element={<Outlet context={{ dashboard: disabled && { school: { disabledFeatures: disabled } }, dashboardError }} />}>
            <Route path="/x" element={<FeatureRoute portal={portal} path={path}><p>the page</p></FeatureRoute>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )

  it('shows the page while its tool is on, and core pages always', () => {
    expect(render('admin', 'fee-management', [])).toContain('the page')
    expect(render('admin', 'students', ['FEES', 'TESTS'])).toContain('the page')
    expect(render('admin', 'students', undefined)).toContain('the page')
  })

  it("holds a tool's page until the school's settings arrive, so a turned-off one never loads", () => {
    const loading = render('admin', 'fee-management', undefined)
    expect(loading).not.toContain('the page')
    expect(loading).toContain('Loading')
    // If the settings can't be loaded, the page shows and the API still refuses what's off.
    expect(render('admin', 'fee-management', undefined, new Error('offline'))).toContain('the page')
  })

  it('says a turned-off tool is off, and who can turn it on', () => {
    const admin = render('admin', 'fee-management', ['FEES'])
    expect(admin).not.toContain('the page')
    expect(admin).toContain('Fee Management is turned off')
    expect(admin).toContain('The school owner can turn it on')
    const teacher = render('teacher', 'courses', ['STUDY_MATERIAL'])
    expect(teacher).toContain('Study Material &amp; Assignments is turned off')
    expect(teacher).toContain("Ask your school")
  })

  it('names both tools of a shared page when both are off', () => {
    expect(render('admin', 'daily-reports', ['DAILY_REPORTS', 'STUDENT_REPORTS'])).toContain('Daily Reports and Student Reports are turned off')
  })
})
