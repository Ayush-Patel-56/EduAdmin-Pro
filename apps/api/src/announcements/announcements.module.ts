import { Module } from '@nestjs/common';
import { AcademicModule } from '../academic/academic.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { AnnouncementsController, TeacherAnnouncementsController } from './announcements.controller.js';
import { AnnouncementsService } from './announcements.service.js';

@Module({
  imports: [AuthModule, AcademicModule, StorageModule],
  controllers: [AnnouncementsController, TeacherAnnouncementsController],
  providers: [AnnouncementsService],
})
export class AnnouncementsModule {}
