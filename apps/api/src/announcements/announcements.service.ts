import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { withinEntryRange } from '../common/dates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FilesService } from '../storage/files.service.js';
import type { AnnouncementDto, AnnouncementQuery } from './announcements.dto.js';

export const PAGE_SIZE = 20;

const SELECT = {
  id: true,
  category: true,
  customCategory: true,
  date: true,
  title: true,
  body: true,
  fileId: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { fullName: true } },
  file: { select: { id: true, key: true, schoolId: true, originalName: true, contentType: true, size: true } },
} as const;

/** A calendar day stored as a DATE column: midnight UTC of that day. */
function dayOf(iso: string) {
  const day = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== iso) throw new BadRequestException('Pick a real date');
  return withinEntryRange(day, 'Date');
}

/**
 * Announcements (PRD 4.1, dashboard "Announcements"): the school's admins
 * write them, with the day they are about, a type and an optional PDF or
 * image; every teacher of the school reads them. Callers check who is asking.
 */
@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
  ) {}

  async list(schoolId: string, query: AnnouncementQuery) {
    const page = query.page ?? 1;
    const where = { schoolId, ...(query.category && { category: query.category }) };
    const [rows, total] = await Promise.all([
      this.prisma.announcement.findMany({
        where,
        select: SELECT,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      this.prisma.announcement.count({ where }),
    ]);
    const items = await Promise.all(
      rows.map(async (a) => ({
        id: a.id,
        category: a.category,
        customCategory: a.customCategory,
        date: a.date.toISOString().slice(0, 10),
        title: a.title,
        body: a.body,
        attachment: a.file
          ? { id: a.file.id, name: a.file.originalName, contentType: a.file.contentType, size: a.file.size, url: await this.files.url(a.file) }
          : null,
        createdBy: a.createdBy?.fullName ?? null,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
      })),
    );
    return { items, total, page, pageSize: PAGE_SIZE };
  }

  async create(schoolId: string, userId: string, dto: AnnouncementDto) {
    const data = this.data(dto);
    if (data.fileId) await this.files.claim(schoolId, data.fileId, 'ANNOUNCEMENT_ATTACHMENT', userId);
    return this.prisma.announcement.create({ data: { schoolId, createdById: userId, ...data }, select: { id: true } });
  }

  async update(schoolId: string, userId: string, id: string, dto: AnnouncementDto) {
    const current = await this.find(schoolId, id);
    const data = this.data(dto);
    if (data.fileId) await this.files.claim(schoolId, data.fileId, 'ANNOUNCEMENT_ATTACHMENT', userId, current.fileId);
    await this.prisma.announcement.update({ where: { id }, data });
    // A replaced or removed attachment goes with it.
    if (current.file && current.fileId !== data.fileId) await this.files.discardQuietly([current.file]);
    return { id };
  }

  async remove(schoolId: string, id: string) {
    const current = await this.find(schoolId, id);
    await this.prisma.announcement.delete({ where: { id } });
    if (current.file) await this.files.discardQuietly([current.file]);
    return { ok: true };
  }

  private async find(schoolId: string, id: string) {
    const row = await this.prisma.announcement.findFirst({
      where: { id, schoolId },
      select: { id: true, fileId: true, file: { select: { id: true, key: true, schoolId: true } } },
    });
    if (!row) throw new NotFoundException('Announcement not found');
    return row;
  }

  private data(dto: AnnouncementDto) {
    return {
      date: dayOf(dto.date),
      category: dto.category,
      // The database allows a label exactly when the type is CUSTOM.
      customCategory: dto.category === 'CUSTOM' ? (dto.customCategory ?? null) : null,
      title: dto.title,
      body: dto.body,
      fileId: dto.fileId ?? null,
    };
  }
}
