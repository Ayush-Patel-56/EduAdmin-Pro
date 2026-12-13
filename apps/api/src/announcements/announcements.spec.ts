import { BadRequestException, ForbiddenException, NotFoundException, ValidationPipe } from '@nestjs/common';
import type { AccessService } from '../academic/access.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { FilesService } from '../storage/files.service.js';
import { AnnouncementsController, TeacherAnnouncementsController } from './announcements.controller.js';
import { AnnouncementDto, AnnouncementQuery } from './announcements.dto.js';
import { AnnouncementsService } from './announcements.service.js';

// The same pipe options main.ts uses.
const pipe = new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true });
const parse = (body: object) => pipe.transform(body, { type: 'body', metatype: AnnouncementDto }) as Promise<AnnouncementDto>;
const FILE = '5b2a9a0e-8a7c-4c1e-9b7e-2f1d6a4c3b21';
const OTHER_FILE = '0d9c8b7a-6f5e-4d3c-8b2a-1f0e9d8c7b6a';
const valid = { date: '2026-12-25', category: 'HOLIDAY', title: 'Christmas', body: 'The school is closed on 25 December.' };

describe('AnnouncementDto', () => {
  it('accepts a complete announcement, with or without an attachment', async () => {
    await expect(parse(valid)).resolves.toMatchObject(valid);
    await expect(parse({ ...valid, fileId: FILE })).resolves.toMatchObject({ fileId: FILE });
    await expect(parse({ ...valid, fileId: null })).resolves.toMatchObject({ fileId: null });
  });

  it('needs the date, a known type, a title and the message', async () => {
    for (const [field, message] of [
      ['date', 'Pick the announcement date'],
      ['category', 'Select the type of announcement'],
      ['title', 'Title is required'],
      ['body', 'Write the announcement'],
    ] as const) {
      await expect(parse({ ...valid, [field]: '   ' })).rejects.toBeInstanceOf(BadRequestException);
      const err = await parse({ ...valid, [field]: '' }).catch((e: BadRequestException) => e.getResponse() as { message: string[] });
      expect(JSON.stringify(err)).toContain(message);
    }
    await expect(parse({ ...valid, category: 'PARTY' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('a custom type needs its own label, up to 40 characters', async () => {
    await expect(parse({ ...valid, category: 'CUSTOM' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(parse({ ...valid, category: 'CUSTOM', customCategory: '  ' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(parse({ ...valid, category: 'CUSTOM', customCategory: 'x'.repeat(41) })).rejects.toBeInstanceOf(BadRequestException);
    await expect(parse({ ...valid, category: 'CUSTOM', customCategory: '  Sports   Day ' })).resolves.toMatchObject({ customCategory: 'Sports Day' });
  });

  it('keeps line breaks in the message and limits the lengths', async () => {
    await expect(parse({ ...valid, body: '  Line one\r\nLine two  ' })).resolves.toMatchObject({ body: 'Line one\nLine two' });
    await expect(parse({ ...valid, title: 'x'.repeat(151) })).rejects.toBeInstanceOf(BadRequestException);
    await expect(parse({ ...valid, body: 'x'.repeat(5001) })).rejects.toBeInstanceOf(BadRequestException);
    await expect(parse({ ...valid, fileId: 'not-a-uuid' })).rejects.toBeInstanceOf(BadRequestException);
  });
});

function build() {
  const row = (over: object = {}) => ({
    id: 'a1', schoolId: 's1', category: 'HOLIDAY', customCategory: null, date: new Date('2026-12-25T00:00:00Z'), title: 'Christmas',
    body: 'Closed', fileId: null, file: null, createdBy: { fullName: 'Principal' }, createdAt: new Date('2026-12-10T05:00:00Z'), updatedAt: new Date('2026-12-10T05:00:00Z'), ...over,
  });
  const announcement = {
    findMany: vi.fn().mockResolvedValue([row()]),
    count: vi.fn().mockResolvedValue(1),
    findFirst: vi.fn().mockResolvedValue(row()),
    create: vi.fn().mockResolvedValue({ id: 'a1' }),
    update: vi.fn().mockResolvedValue({ id: 'a1' }),
    delete: vi.fn().mockResolvedValue({ id: 'a1' }),
  };
  const files = {
    claim: vi.fn().mockResolvedValue(undefined),
    discardQuietly: vi.fn().mockResolvedValue(undefined),
    url: vi.fn().mockResolvedValue('https://files.example/signed'),
  };
  const service = new AnnouncementsService({ announcement } as unknown as PrismaService, files as unknown as FilesService);
  return { service, announcement, files, row };
}
const dto = (over: Partial<AnnouncementDto> = {}) => ({ ...valid, ...over }) as AnnouncementDto;

describe('AnnouncementsService', () => {
  it('lists the school\'s announcements newest date first, 20 a page, with a link to each attachment', async () => {
    const { service, announcement, files, row } = build();
    const file = { id: FILE, key: 'k', originalName: 'notice.pdf', contentType: 'application/pdf', size: 1200 };
    announcement.findMany.mockResolvedValue([row({ fileId: FILE, file })]);
    const page = await service.list('s1', { page: 2, category: 'HOLIDAY' } as AnnouncementQuery);
    expect(announcement.findMany.mock.calls[0][0]).toMatchObject({
      where: { schoolId: 's1', category: 'HOLIDAY' },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      skip: 20,
      take: 20,
    });
    expect(page).toMatchObject({ total: 1, page: 2, pageSize: 20 });
    expect(page.items[0]).toMatchObject({
      id: 'a1', category: 'HOLIDAY', customCategory: null, date: '2026-12-25', title: 'Christmas', body: 'Closed', createdBy: 'Principal',
      attachment: { id: FILE, name: 'notice.pdf', contentType: 'application/pdf', size: 1200, url: 'https://files.example/signed' },
    });
    expect(files.url).toHaveBeenCalledWith(file);
  });

  it('creates one: the attachment must be this admin\'s own unused upload, and only a custom type keeps its label', async () => {
    const { service, announcement, files } = build();
    await service.create('s1', 'admin-1', dto({ fileId: FILE, customCategory: 'ignored' }));
    expect(files.claim).toHaveBeenCalledWith('s1', FILE, 'ANNOUNCEMENT_ATTACHMENT', 'admin-1');
    expect(announcement.create.mock.calls[0][0].data).toMatchObject({
      schoolId: 's1', createdById: 'admin-1', category: 'HOLIDAY', customCategory: null, date: new Date('2026-12-25T00:00:00Z'), title: 'Christmas', fileId: FILE,
    });
    await service.create('s1', 'admin-1', dto({ category: 'CUSTOM', customCategory: 'Sports Day' }));
    expect(announcement.create.mock.calls[1][0].data).toMatchObject({ category: 'CUSTOM', customCategory: 'Sports Day', fileId: null });
  });

  it('refuses a date that does not exist', async () => {
    const { service, announcement } = build();
    await expect(service.create('s1', 'admin-1', dto({ date: '2026-02-30' }))).rejects.toThrow('Pick a real date');
    expect(announcement.create).not.toHaveBeenCalled();
  });

  it("edits only this school's announcement; a replaced or removed attachment is deleted", async () => {
    const { service, announcement, files, row } = build();
    const old = { id: FILE, key: 'k-old', schoolId: 's1' };
    announcement.findFirst.mockResolvedValue(row({ fileId: FILE, file: old }));
    await service.update('s1', 'admin-1', 'a1', dto({ fileId: OTHER_FILE }));
    expect(announcement.findFirst.mock.calls[0][0].where).toEqual({ id: 'a1', schoolId: 's1' });
    expect(files.claim).toHaveBeenCalledWith('s1', OTHER_FILE, 'ANNOUNCEMENT_ATTACHMENT', 'admin-1', FILE);
    expect(announcement.update.mock.calls[0][0].data).toMatchObject({ fileId: OTHER_FILE });
    expect(files.discardQuietly).toHaveBeenCalledWith([old]);

    files.discardQuietly.mockClear();
    await service.update('s1', 'admin-1', 'a1', dto({ fileId: null }));
    expect(announcement.update.mock.calls[1][0].data).toMatchObject({ fileId: null });
    expect(files.discardQuietly).toHaveBeenCalledWith([old]);

    // Keeping the same file deletes nothing.
    files.discardQuietly.mockClear();
    await service.update('s1', 'admin-1', 'a1', dto({ fileId: FILE }));
    expect(files.discardQuietly).not.toHaveBeenCalled();

    announcement.findFirst.mockResolvedValue(null);
    await expect(service.update('s1', 'admin-1', 'other', dto())).rejects.toBeInstanceOf(NotFoundException);
  });

  it('deleting one deletes its attachment too', async () => {
    const { service, announcement, files, row } = build();
    const old = { id: FILE, key: 'k-old', schoolId: 's1' };
    announcement.findFirst.mockResolvedValue(row({ fileId: FILE, file: old }));
    await expect(service.remove('s1', 'a1')).resolves.toEqual({ ok: true });
    expect(announcement.delete).toHaveBeenCalledWith({ where: { id: 'a1' } });
    expect(files.discardQuietly).toHaveBeenCalledWith([old]);
    announcement.findFirst.mockResolvedValue(null);
    await expect(service.remove('s1', 'nope')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('who may do what', () => {
  const auth = { userId: 'u1', sessionId: 's', activeSchoolId: null };
  const service = { list: vi.fn().mockResolvedValue({ items: [] }), create: vi.fn(), update: vi.fn(), remove: vi.fn() };

  it('every admin route checks the caller is an admin of that school first', async () => {
    const assertAdmin = vi.fn().mockRejectedValue(new ForbiddenException('admins only'));
    const controller = new AnnouncementsController({ assertAdmin } as unknown as AccessService, service as unknown as AnnouncementsService);
    await expect(controller.list(auth, 's1', {} as AnnouncementQuery)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.create(auth, 's1', dto())).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.update(auth, 's1', 'a1', dto())).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.remove(auth, 's1', 'a1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(assertAdmin).toHaveBeenCalledTimes(4);
    expect(service.create).not.toHaveBeenCalled();
    expect(service.update).not.toHaveBeenCalled();
    expect(service.remove).not.toHaveBeenCalled();
  });

  it("a teacher reads their own school's announcements, and has no way to write one", async () => {
    const teacherScope = vi.fn().mockResolvedValue({ schoolId: 's9', active: true });
    const controller = new TeacherAnnouncementsController({ teacherScope } as unknown as AccessService, service as unknown as AnnouncementsService);
    await controller.list(auth, { page: 1 } as AnnouncementQuery);
    expect(service.list).toHaveBeenCalledWith('s9', { page: 1 });
    expect(Object.getOwnPropertyNames(TeacherAnnouncementsController.prototype).sort()).toEqual(['constructor', 'list']);
  });
});
