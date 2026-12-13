import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AnnouncementList } from '@/features/portal/Announcements'
import { checkFile } from '@/lib/upload'
import { AnnouncementCard } from './AnnouncementCard'
import { announcementPayload, typeLabel, validateAnnouncement, type AnnouncementForm } from './announcementForm'
import type { Announcement } from './api'

const form = (over: Partial<AnnouncementForm> = {}): AnnouncementForm => ({
  date: '2026-12-25',
  category: 'HOLIDAY',
  customCategory: '',
  title: 'Christmas',
  body: 'The school is closed.',
  fileId: null,
  ...over,
})

describe('announcement form', () => {
  it('a complete one has no problems', () => {
    expect(validateAnnouncement(form())).toEqual({})
  })

  it('names each missing field, as the API does', () => {
    expect(validateAnnouncement(form({ date: '', category: '', title: '  ', body: '' }))).toEqual({
      date: 'Pick the announcement date',
      category: 'Select the type of announcement',
      title: 'Title is required',
      body: 'Write the announcement',
    })
  })

  it('a custom type needs its own label, up to 40 characters', () => {
    expect(validateAnnouncement(form({ category: 'CUSTOM' }))).toEqual({ customCategory: 'Enter the custom type' })
    expect(validateAnnouncement(form({ category: 'CUSTOM', customCategory: 'x'.repeat(41) }))).toEqual({
      customCategory: 'Keep the custom type under 40 characters',
    })
    expect(validateAnnouncement(form({ category: 'CUSTOM', customCategory: 'Sports Day' }))).toEqual({})
  })

  it('sends the custom label only with the custom type', () => {
    expect(announcementPayload(form({ customCategory: 'left over' }))).toMatchObject({ category: 'HOLIDAY', customCategory: null })
    expect(announcementPayload(form({ category: 'CUSTOM', customCategory: '  Sports Day ', title: ' Sports ' }))).toMatchObject({
      category: 'CUSTOM',
      customCategory: 'Sports Day',
      title: 'Sports',
    })
  })

  it('types read as words, a custom one as its own label', () => {
    expect(typeLabel('HOLIDAY')).toBe('Holiday')
    expect(typeLabel('MEETING')).toBe('Meeting')
    expect(typeLabel('CUSTOM', 'Sports Day')).toBe('Sports Day')
    expect(typeLabel('CUSTOM', null)).toBe('Custom')
  })

  it('an attachment is a PDF or an image up to 10 MB', () => {
    const file = (name: string, type: string, size = 1000) => new File([new Uint8Array(size)], name, { type })
    expect(checkFile('ANNOUNCEMENT_ATTACHMENT', file('notice.pdf', 'application/pdf'))).toBeNull()
    expect(checkFile('ANNOUNCEMENT_ATTACHMENT', file('poster.png', 'image/png'))).toBeNull()
    expect(checkFile('ANNOUNCEMENT_ATTACHMENT', file('notes.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'))).toMatch(/PDF or a JPG, PNG or WebP image/)
    expect(checkFile('ANNOUNCEMENT_ATTACHMENT', file('big.pdf', 'application/pdf', 11 * 1024 * 1024))).toMatch(/up to 10 MB/)
  })
})

const announcement = (over: Partial<Announcement> = {}): Announcement => ({
  id: 'a1',
  category: 'HOLIDAY',
  customCategory: null,
  date: '2026-12-25',
  title: 'Christmas',
  body: 'Closed on 25 December.\nReopens on 26th.',
  attachment: null,
  createdBy: 'Principal Rao',
  createdAt: '2026-12-10T05:00:00Z',
  updatedAt: '2026-12-10T05:00:00Z',
  ...over,
})

describe('AnnouncementCard', () => {
  it('shows the type, the day, the message and who posted it', () => {
    const html = renderToStaticMarkup(<AnnouncementCard announcement={announcement()} />)
    expect(html).toContain('Holiday')
    expect(html).toContain('25 Dec 2026')
    expect(html).toContain('Christmas')
    expect(html).toContain('Reopens on 26th.')
    expect(html).toContain('Posted by Principal Rao')
  })

  it('an image attachment shows as a picture, a PDF as a link with its size', () => {
    const image = renderToStaticMarkup(
      <AnnouncementCard announcement={announcement({ attachment: { id: 'f', name: 'poster.png', contentType: 'image/png', size: 2048, url: 'https://files.example/p' } })} />,
    )
    expect(image).toContain('<img src="https://files.example/p" alt="poster.png"')
    const pdf = renderToStaticMarkup(
      <AnnouncementCard announcement={announcement({ attachment: { id: 'f', name: 'notice.pdf', contentType: 'application/pdf', size: 2048, url: 'https://files.example/n' } })} />,
    )
    expect(pdf).toContain('href="https://files.example/n"')
    expect(pdf).toContain('notice.pdf')
    expect(pdf).toContain('2 KB')
    expect(pdf).not.toContain('<img')
  })

  it('a custom type shows the admin’s own label', () => {
    expect(renderToStaticMarkup(<AnnouncementCard announcement={announcement({ category: 'CUSTOM', customCategory: 'Sports Day' })} />)).toContain('Sports Day')
  })
})

describe('dashboard Announcements card', () => {
  const items = [{ id: 'a1', category: 'CUSTOM', customCategory: 'Sports Day', title: 'Sports day', date: '2026-12-25', createdAt: '2026-12-10T05:00:00Z' }]

  it('lists each with its type and the day it is about, and links to the full page', () => {
    const teacher = renderToStaticMarkup(
      <MemoryRouter>
        <AnnouncementList items={items} moreTo="/teacher/announcements" />
      </MemoryRouter>,
    )
    expect(teacher).toContain('Sports Day')
    expect(teacher).toContain('25 Dec 2026')
    expect(teacher).toContain('href="/teacher/announcements"')
    expect(teacher).toContain('View All')
    const admin = renderToStaticMarkup(
      <MemoryRouter>
        <AnnouncementList items={items} moreTo="/management/announcements" moreLabel="Manage All" />
      </MemoryRouter>,
    )
    expect(admin).toContain('Manage All')
  })
})
