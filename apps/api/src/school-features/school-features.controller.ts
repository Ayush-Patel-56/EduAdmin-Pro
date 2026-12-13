import { Body, Controller, Get, Param, ParseUUIDPipe, Put, UseGuards } from '@nestjs/common';
import { Auth, type AuthContext, SessionGuard } from '../auth/session.guard.js';
import { UpdateSchoolFeaturesDto } from './school-features.dto.js';
import { SchoolFeaturesService } from './school-features.service.js';

/** Settings → Features: which optional tools the school uses. */
@Controller('schools/:schoolId/features')
@UseGuards(SessionGuard)
export class SchoolFeaturesController {
  constructor(private readonly features: SchoolFeaturesService) {}

  @Get()
  get(@Auth() auth: AuthContext, @Param('schoolId', ParseUUIDPipe) schoolId: string) {
    return this.features.get(auth, schoolId);
  }

  @Put()
  update(@Auth() auth: AuthContext, @Param('schoolId', ParseUUIDPipe) schoolId: string, @Body() dto: UpdateSchoolFeaturesDto) {
    return this.features.update(auth, schoolId, dto.disabled);
  }
}
