import { ForbiddenException, SetMetadata } from '@nestjs/common';
import { SchoolFeature } from '../generated/prisma/client.js';

export { SchoolFeature };

/** Every optional tool, in the order the Features dialog lists them, with its name. */
export const FEATURE_LABELS: Record<SchoolFeature, string> = {
  CURRICULUM: 'Curriculum',
  RECRUITMENT: 'Recruitment',
  STUDENT_REPORTS: 'Student Reports',
  DAILY_REPORTS: 'Daily Reports',
  STUDENT_RATINGS: 'Student Ratings',
  FEES: 'Fee Management',
  TESTS: 'Tests & Question Bank',
  ATTENDANCE: 'Attendance',
  FEEDBACK: 'Feedback',
  COUNSELING: 'Counseling',
  PTM_NOTES: 'PTM Notes',
  MEETINGS: 'Meetings',
  STUDY_MATERIAL: 'Study Material & Assignments',
};

export const FEATURES = Object.keys(FEATURE_LABELS) as SchoolFeature[];

/** The 403 every switched-off tool answers with; the web shows the message and hides the tool. */
export class FeatureDisabledException extends ForbiddenException {
  constructor(feature: SchoolFeature) {
    super({
      statusCode: 403,
      error: 'Forbidden',
      code: 'FEATURE_DISABLED',
      feature,
      message: `${FEATURE_LABELS[feature]} is turned off for this school`,
    });
  }
}

export const FEATURE_METADATA = 'schoolFeature';

/**
 * Marks a controller (or one route) as part of an optional tool. FeatureInterceptor then
 * refuses it for a school that has the tool turned off: the school is :schoolId for admin
 * routes, or the teacher's school for /teacher routes.
 */
export const RequiresFeature = (feature: SchoolFeature) => SetMetadata(FEATURE_METADATA, feature);
