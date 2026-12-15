import { ForbiddenException, type CallHandler, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { of } from 'rxjs';
import { AdminAssessmentsController, TeacherAssessmentsController } from '../assessments/assessments.controller.js';
import { AdminAttendanceController, TeacherAttendanceController } from '../attendance/attendance.controller.js';
import { AdminCounselingController, CounselingOptionsController, TeacherCounselingController } from '../counseling/counseling.controller.js';
import { CurriculumController } from '../curriculum/curriculum.controller.js';
import { AdminDailyReportsController, TeacherDailyReportsController } from '../daily-reports/daily-reports.controller.js';
import { AdminFeedbackController, TeacherFeedbackController } from '../feedback/feedback.controller.js';
import { FeesController } from '../fees/fees.controller.js';
import { MeetingsController } from '../meetings/meetings.controller.js';
import { AdminPtmNotesController, TeacherPtmNotesController } from '../ptm-notes/ptm-notes.controller.js';
import { SchoolsController } from '../schools/schools.controller.js';
import { AdminStudentReportsController, TeacherRatingsController, TeacherStudentReportsController } from '../student-reports/student-reports.controller.js';
import { AdminWorkspaceController, TeacherWorkspaceController, WorkspaceOptionsController } from '../workspace/workspace.controller.js';
import { FeatureInterceptor } from './feature.interceptor.js';
import { FEATURE_METADATA, FEATURES, FeatureDisabledException } from './school-features.js';
import { inOrder, type SchoolFeaturesService } from './school-features.service.js';

describe('school feature controls', () => {
  it.each([
    [AdminAssessmentsController, 'TESTS'],
    [TeacherAssessmentsController, 'TESTS'],
    [AdminAttendanceController, 'ATTENDANCE'],
    [TeacherAttendanceController, 'ATTENDANCE'],
    [AdminCounselingController, 'COUNSELING'],
    [TeacherCounselingController, 'COUNSELING'],
    [CurriculumController, 'CURRICULUM'],
    [AdminDailyReportsController, 'DAILY_REPORTS'],
    [TeacherDailyReportsController, 'DAILY_REPORTS'],
    [AdminFeedbackController, 'FEEDBACK'],
    [TeacherFeedbackController, 'FEEDBACK'],
    [FeesController, 'FEES'],
    [MeetingsController, 'MEETINGS'],
    [AdminPtmNotesController, 'PTM_NOTES'],
    [TeacherPtmNotesController, 'PTM_NOTES'],
    [AdminStudentReportsController, 'STUDENT_REPORTS'],
    [TeacherStudentReportsController, 'STUDENT_REPORTS'],
    [TeacherRatingsController, 'STUDENT_RATINGS'],
    [AdminWorkspaceController, 'STUDY_MATERIAL'],
    [TeacherWorkspaceController, 'STUDY_MATERIAL'],
  ])('%o belongs to %s', (controller, feature) => {
    expect(Reflect.getMetadata(FEATURE_METADATA, controller)).toBe(feature);
  });

  it.each([SchoolsController, CounselingOptionsController, WorkspaceOptionsController])('%o is always on (no school, or core)', (controller) => {
    expect(Reflect.getMetadata(FEATURE_METADATA, controller)).toBeUndefined();
  });

  it('stores the turned-off list without repeats, in the catalog order', () => {
    expect(inOrder(['FEEDBACK', 'FEES', 'CURRICULUM', 'FEES'])).toEqual(['CURRICULUM', 'FEES', 'FEEDBACK']);
    expect(inOrder([...FEATURES].reverse())).toEqual(FEATURES);
  });

  it('names the tool in the 403', () => {
    const err = new FeatureDisabledException('STUDY_MATERIAL');
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.getResponse()).toEqual({
      statusCode: 403,
      error: 'Forbidden',
      code: 'FEATURE_DISABLED',
      feature: 'STUDY_MATERIAL',
      message: 'Study Material & Assignments is turned off for this school',
    });
  });

  describe('FeatureInterceptor', () => {
    const disabledFor = vi.fn();
    const interceptor = new FeatureInterceptor(new Reflector(), { disabledFor } as unknown as SchoolFeaturesService);
    const next: CallHandler = { handle: () => of('handled') };
    const context = (controller: object, params: Record<string, string>, auth: object | undefined = { userId: 'u1' }) =>
      ({
        getType: () => 'http',
        getClass: () => controller,
        getHandler: () => function route() {},
        switchToHttp: () => ({ getRequest: () => ({ params, auth }) }),
      }) as unknown as ExecutionContext;

    beforeEach(() => disabledFor.mockReset());

    it("doesn't touch the database for routes outside the optional tools", async () => {
      await interceptor.intercept(context(SchoolsController, { schoolId: 's1' }), next);
      expect(disabledFor).not.toHaveBeenCalled();
    });

    it("checks :schoolId for admin routes and the teacher's school otherwise", async () => {
      disabledFor.mockResolvedValue([]);
      await interceptor.intercept(context(FeesController, { schoolId: 's1' }), next);
      expect(disabledFor).toHaveBeenLastCalledWith('u1', 's1');
      await interceptor.intercept(context(TeacherAttendanceController, {}), next);
      expect(disabledFor).toHaveBeenLastCalledWith('u1', undefined);
    });

    it('refuses a turned-off tool and lets the others through', async () => {
      disabledFor.mockResolvedValue(['FEES']);
      await expect(interceptor.intercept(context(FeesController, { schoolId: 's1' }), next)).rejects.toBeInstanceOf(FeatureDisabledException);
      await expect(interceptor.intercept(context(MeetingsController, { schoolId: 's1' }), next)).resolves.toBeDefined();
    });

    it("leaves non-members to the route's own checks", async () => {
      disabledFor.mockResolvedValue(null);
      await expect(interceptor.intercept(context(FeesController, { schoolId: 's1' }), next)).resolves.toBeDefined();
    });
  });
});

describe('UpdateSchoolFeaturesDto (#132)', () => {
  const first = async (body: object) => {
    const { plainToInstance } = await import('class-transformer');
    const { validate } = await import('class-validator');
    const { UpdateSchoolFeaturesDto } = await import('./school-features.dto.js');
    const errors = await validate(plainToInstance(UpdateSchoolFeaturesDto, body));
    // Like main.ts: the first message of the first field.
    return errors.length ? Object.values(errors[0].constraints ?? {})[0] : null;
  };

  it('a body that is not a list of features says so first', async () => {
    expect(await first({ disabled: 'FEES' })).toBe('disabled must be a list of features');
    expect(await first({})).toBe('disabled must be a list of features');
    expect(await first({ disabled: ['TELEPORT'] })).toBe('Unknown feature');
    expect(await first({ disabled: ['FEES'] })).toBeNull();
  });
});

