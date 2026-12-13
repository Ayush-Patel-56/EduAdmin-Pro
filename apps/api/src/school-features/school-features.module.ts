import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AcademicModule } from '../academic/academic.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { FeatureInterceptor } from './feature.interceptor.js';
import { SchoolFeaturesController } from './school-features.controller.js';
import { SchoolFeaturesService } from './school-features.service.js';

/** Per-school feature controls. Global so any module can check a tool is on. */
@Global()
@Module({
  imports: [AuthModule, AcademicModule],
  controllers: [SchoolFeaturesController],
  providers: [SchoolFeaturesService, { provide: APP_INTERCEPTOR, useClass: FeatureInterceptor }],
  exports: [SchoolFeaturesService],
})
export class SchoolFeaturesModule {}
