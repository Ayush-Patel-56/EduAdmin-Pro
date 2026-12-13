import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AccessService } from '../academic/access.service.js';
import { Auth, type AuthContext, SessionGuard } from '../auth/session.guard.js';
import { AnnouncementDto, AnnouncementQuery } from './announcements.dto.js';
import { AnnouncementsService } from './announcements.service.js';

const Id = (name: string) => Param(name, ParseUUIDPipe);

/** Announcements for admins: every route checks the caller is an admin of :schoolId first. */
@Controller('schools/:schoolId/announcements')
@UseGuards(SessionGuard)
export class AnnouncementsController {
  constructor(
    private readonly access: AccessService,
    private readonly announcements: AnnouncementsService,
  ) {}

  @Get()
  async list(@Auth() auth: AuthContext, @Id('schoolId') schoolId: string, @Query() query: AnnouncementQuery) {
    await this.access.assertAdmin(auth.userId, schoolId);
    return this.announcements.list(schoolId, query);
  }

  @Post()
  async create(@Auth() auth: AuthContext, @Id('schoolId') schoolId: string, @Body() dto: AnnouncementDto) {
    await this.access.assertAdmin(auth.userId, schoolId);
    return this.announcements.create(schoolId, auth.userId, dto);
  }

  @Patch(':id')
  async update(@Auth() auth: AuthContext, @Id('schoolId') schoolId: string, @Id('id') id: string, @Body() dto: AnnouncementDto) {
    await this.access.assertAdmin(auth.userId, schoolId);
    return this.announcements.update(schoolId, auth.userId, id, dto);
  }

  @Delete(':id')
  async remove(@Auth() auth: AuthContext, @Id('schoolId') schoolId: string, @Id('id') id: string) {
    await this.access.assertAdmin(auth.userId, schoolId);
    return this.announcements.remove(schoolId, id);
  }
}

/** A teacher reads their school's announcements; there is nothing to write here. */
@Controller('teacher/announcements')
@UseGuards(SessionGuard)
export class TeacherAnnouncementsController {
  constructor(
    private readonly access: AccessService,
    private readonly announcements: AnnouncementsService,
  ) {}

  @Get()
  async list(@Auth() auth: AuthContext, @Query() query: AnnouncementQuery) {
    const scope = await this.access.teacherScope(auth.userId);
    return this.announcements.list(scope.schoolId, query);
  }
}
