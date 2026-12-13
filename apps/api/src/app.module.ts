import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from './throttler/index.js';
import { AppController } from './app.controller.js';
import { AcademicModule } from './academic/academic.module.js';
import { AuthModule } from './auth/auth.module.js';
import { validateEnv } from './config/env.js';
import { CurriculumModule } from './curriculum/curriculum.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RateLimitModule } from './rate-limit/rate-limit.module.js';
import { RateLimitService } from './rate-limit/rate-limit.service.js';
import { throttlerOptions } from './rate-limit/throttler.options.js';
import { RecruitmentModule } from './recruitment/recruitment.module.js';
import { SchoolFeaturesModule } from './school-features/school-features.module.js';
import { SchoolsModule } from './schools/schools.module.js';
import { StorageModule } from './storage/storage.module.js';
import { StudentsModule } from './students/students.module.js';
import { CounselingModule } from './counseling/counseling.module.js';
import { TeacherPortalModule } from './teacher-portal/teacher-portal.module.js';
import { WorkspaceModule } from './workspace/workspace.module.js';
import { ScheduleModule } from './schedule/schedule.module.js';
import { AttendanceModule } from './attendance/attendance.module.js';
import { FeesModule } from './fees/fees.module.js';
import { MeetingsModule } from './meetings/meetings.module.js';
import { CalendarModule } from './calendar/calendar.module.js';
import { AnnouncementsModule } from './announcements/announcements.module.js';
import { DailyReportsModule } from './daily-reports/daily-reports.module.js';
import { FeedbackModule } from './feedback/feedback.module.js';
import { PtmNotesModule } from './ptm-notes/ptm-notes.module.js';
import { AssessmentsModule } from './assessments/assessments.module.js';
import { StudentReportsModule } from './student-reports/student-reports.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRootAsync({
      imports: [RateLimitModule],
      inject: [RateLimitService],
      useFactory: throttlerOptions,
    }),
    PrismaModule,
    RateLimitModule,
    AuthModule,
    SchoolsModule,
    SchoolFeaturesModule,
    AcademicModule,
    CurriculumModule,
    RecruitmentModule,
    StorageModule,
    StudentsModule,
    TeacherPortalModule,
    WorkspaceModule,
    CounselingModule,
    ScheduleModule,
    AttendanceModule,
    FeesModule,
    MeetingsModule,
    CalendarModule,
    AnnouncementsModule,
    DailyReportsModule,
    FeedbackModule,
    PtmNotesModule,
    AssessmentsModule,
    StudentReportsModule,
    NotificationsModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
