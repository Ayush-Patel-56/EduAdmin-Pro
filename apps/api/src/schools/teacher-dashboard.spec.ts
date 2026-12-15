import type { AccessService } from '../academic/access.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { ScheduleService } from '../schedule/schedule.service.js';
import type { FilesService } from '../storage/files.service.js';
import { SchoolsService } from './schools.service.js';

// #18: the teacher dashboard's "assignments to grade" only counts for a
// teacher who is still active in the school.
describe('SchoolsService.teacherDashboard: assignments to grade', () => {
  const build = (status: 'ACTIVE' | 'INACTIVE') => {
    const prisma = {
      user: { findUniqueOrThrow: vi.fn().mockResolvedValue({ accountType: 'TEACHER' }) },
      schoolMembership: {
        findFirst: vi.fn().mockResolvedValue({
          school: { id: 's1', name: 'S', board: 'CBSE', classes: [], mouStartDate: null, mouEndDate: null, disabledFeatures: [] as string[], programs: [], announcements: [] },
        }),
      },
      faculty: { findUnique: vi.fn().mockResolvedValue({ id: 'f1', status, batchAssignments: [{ batchId: 'b1' }, { batchId: 'b2' }] }) },
      assignmentSubmission: { count: vi.fn().mockResolvedValue(4) },
      dailyReport: { findMany: vi.fn().mockResolvedValue([]) },
      feedback: { findMany: vi.fn().mockResolvedValue([{ id: 'fb1', content: 'Great doubt sessions', feedbackDate: new Date('2026-10-10T00:00:00Z'), createdAt: new Date('2026-10-18T05:00:00Z') }]) },
      test: { count: vi.fn().mockResolvedValue(2) },
    };
    const schedule = { classesOn: vi.fn().mockResolvedValue([]) };
    const service = new SchoolsService(prisma as unknown as PrismaService, {} as AccessService, {} as FilesService, schedule as unknown as ScheduleService);
    return { prisma, schedule, service };
  };

  it("an active teacher sees the handed-in, ungraded work in their batches", async () => {
    const { prisma, service } = build('ACTIVE');
    const out = await service.teacherDashboard({ userId: 'u1' } as never);
    expect(out.stats.assignmentsToGrade).toBe(4);
    expect(prisma.assignmentSubmission.count.mock.calls[0][0].where).toEqual({
      schoolId: 's1',
      status: { in: ['SUBMITTED', 'LATE'] },
      assignment: { batchId: { in: ['b1', 'b2'] } },
    });
  });

  it('summarises the school classes the same way as the admin dashboard (#152)', async () => {
    const { prisma, service } = build('ACTIVE');
    const school = { id: 's1', name: 'S', board: 'CBSE', classes: ['12th', '9th', '10th', '11th'], mouStartDate: null, mouEndDate: null, disabledFeatures: [] as string[], programs: [], announcements: [] };
    prisma.schoolMembership.findFirst.mockResolvedValue({ school });
    const out = await service.teacherDashboard({ userId: 'u1' } as never);
    expect(out.school?.classesLabel).toBe('9th - 12th');
  });

  it('an inactive teacher sees nothing to grade and no classes', async () => {
    const { prisma, schedule, service } = build('INACTIVE');
    const out = await service.teacherDashboard({ userId: 'u1' } as never);
    expect(out.stats.assignmentsToGrade).toBe(0);
    expect(prisma.assignmentSubmission.count).not.toHaveBeenCalled();
    expect(schedule.classesOn).not.toHaveBeenCalled();
  });
});

describe('SchoolsService.teacherDashboard: pending daily reports', () => {
  const cls = (batchId: string, subject: string | null) => ({
    key: `${batchId}-${subject}`, kind: 'SLOT', id: 'x', title: subject ?? 'Doubt class', subject, type: null,
    batch: { id: batchId, name: batchId, program: 'JEE' }, teacher: null, startMinute: 600, endMinute: 660, time: '10:00 - 11:00', room: null,
  });

  it("counts today's classes (by batch and subject) that have no report from this teacher today", async () => {
    vi.useFakeTimers({ now: new Date('2026-10-18T05:00:00Z') }); // 10:30 IST
    try {
      const findMany = vi.fn().mockResolvedValue([{ batchId: 'b1', subject: 'physics' }]);
      const prisma = {
        user: { findUniqueOrThrow: vi.fn().mockResolvedValue({ accountType: 'TEACHER' }) },
        schoolMembership: {
          findFirst: vi.fn().mockResolvedValue({
            school: { id: 's1', name: 'S', board: 'CBSE', classes: [], mouStartDate: null, mouEndDate: null, disabledFeatures: [] as string[], programs: [], announcements: [] },
          }),
        },
        faculty: { findUnique: vi.fn().mockResolvedValue({ id: 'f1', status: 'ACTIVE', batchAssignments: [{ batchId: 'b1' }, { batchId: 'b2' }] }) },
        assignmentSubmission: { count: vi.fn().mockResolvedValue(0) },
        dailyReport: { findMany },
        feedback: { findMany: vi.fn().mockResolvedValue([]) },
        test: { count: vi.fn().mockResolvedValue(0) },
      };
      // Physics twice in b1 (reported, any letter case), Chemistry in b1 and Physics in b2 (not reported).
      const schedule = { classesOn: vi.fn().mockResolvedValue([cls('b1', 'Physics'), cls('b1', 'Physics'), cls('b1', 'Chemistry'), cls('b2', 'Physics')]) };
      const service = new SchoolsService(prisma as unknown as PrismaService, {} as AccessService, {} as FilesService, schedule as unknown as ScheduleService);
      const out = await service.teacherDashboard({ userId: 'u1' } as never);
      expect(out.stats.pendingDailyReports).toBe(2);
      expect(findMany.mock.calls[0][0].where).toEqual({ schoolId: 's1', facultyId: 'f1', reportDate: new Date('2026-10-18T00:00:00Z') });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('SchoolsService.teacherDashboard: feedback from admin', () => {
  const build = (status: 'ACTIVE' | 'INACTIVE') => {
    const prisma = {
      user: { findUniqueOrThrow: vi.fn().mockResolvedValue({ accountType: 'TEACHER' }) },
      schoolMembership: {
        findFirst: vi.fn().mockResolvedValue({
          school: { id: 's1', name: 'S', board: 'CBSE', classes: [], mouStartDate: null, mouEndDate: null, disabledFeatures: [] as string[], programs: [], announcements: [] },
        }),
      },
      faculty: { findUnique: vi.fn().mockResolvedValue({ id: 'f1', status, batchAssignments: [] }) },
      assignmentSubmission: { count: vi.fn() },
      feedback: { findMany: vi.fn().mockResolvedValue([{ id: 'fb1', content: 'Great doubt sessions', feedbackDate: new Date('2026-10-10T00:00:00Z'), createdAt: new Date('2026-10-18T05:00:00Z') }]) },
      test: { count: vi.fn().mockResolvedValue(2) },
    };
    const service = new SchoolsService(prisma as unknown as PrismaService, {} as AccessService, {} as FilesService, { classesOn: vi.fn() } as unknown as ScheduleService);
    return { prisma, service };
  };

  it('shows the latest feedback sent to them or to all faculty, not dismissed ones', async () => {
    const { prisma, service } = build('ACTIVE');
    const out = await service.teacherDashboard({ userId: 'u1' } as never);
    // The day it was given, not the day the row was created (an imported sheet can say an earlier day).
    expect(out.adminFeedback).toEqual([{ id: 'fb1', message: 'Great doubt sessions', date: '2026-10-10', createdAt: '2026-10-18T05:00:00.000Z' }]);
    const args = prisma.feedback.findMany.mock.calls[0][0];
    expect(args.where).toEqual({
      schoolId: 's1',
      direction: 'MANAGEMENT_TO_TEACHER',
      status: { not: 'DISMISSED' },
      OR: [{ toAllFaculty: true }, { targetFacultyId: 'f1' }],
    });
    expect(args.take).toBe(3);
  });

  it('an inactive teacher sees none', async () => {
    const { prisma, service } = build('INACTIVE');
    const out = await service.teacherDashboard({ userId: 'u1' } as never);
    expect(out.adminFeedback).toEqual([]);
    expect(prisma.feedback.findMany).not.toHaveBeenCalled();
  });

  it("none when the school has Feedback turned off, and the dashboard says what's off", async () => {
    const { prisma, service } = build('ACTIVE');
    prisma.schoolMembership.findFirst.mockResolvedValue({
      school: { id: 's1', name: 'S', board: 'CBSE', classes: [], mouStartDate: null, mouEndDate: null, disabledFeatures: ['FEEDBACK'], programs: [], announcements: [] },
    });
    const out = await service.teacherDashboard({ userId: 'u1' } as never);
    expect(out.adminFeedback).toEqual([]);
    expect(prisma.feedback.findMany).not.toHaveBeenCalled();
    expect(out.school?.disabledFeatures).toEqual(['FEEDBACK']);
  });
});

describe('SchoolsService.teacherDashboard: upcoming tests', () => {
  it('counts the tests of their batches starting in the next 7 days (cancelled ones left out)', async () => {
    vi.useFakeTimers({ now: new Date('2026-10-18T05:00:00Z') });
    try {
      const count = vi.fn().mockResolvedValue(2);
      const prisma = {
        user: { findUniqueOrThrow: vi.fn().mockResolvedValue({ accountType: 'TEACHER' }) },
        schoolMembership: {
          findFirst: vi.fn().mockResolvedValue({
            school: { id: 's1', name: 'S', board: 'CBSE', classes: [], mouStartDate: null, mouEndDate: null, disabledFeatures: [] as string[], programs: [], announcements: [] },
          }),
        },
        faculty: { findUnique: vi.fn().mockResolvedValue({ id: 'f1', status: 'ACTIVE', batchAssignments: [{ batchId: 'b1' }] }) },
        assignmentSubmission: { count: vi.fn().mockResolvedValue(0) },
        dailyReport: { findMany: vi.fn().mockResolvedValue([]) },
        feedback: { findMany: vi.fn().mockResolvedValue([]) },
        test: { count },
      };
      const service = new SchoolsService(prisma as unknown as PrismaService, {} as AccessService, {} as FilesService, { classesOn: vi.fn().mockResolvedValue([]) } as unknown as ScheduleService);
      const out = await service.teacherDashboard({ userId: 'u1' } as never);
      expect(out.stats.upcomingTests).toBe(2);
      expect(count.mock.calls[0][0].where).toEqual({
        schoolId: 's1',
        batchId: { in: ['b1'] },
        status: 'SCHEDULED',
        startsAt: { gte: new Date('2026-10-18T05:00:00Z'), lt: new Date('2026-10-25T05:00:00Z') },
      });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('dashboard announcements', () => {
  const ann = { id: 'a1', category: 'CUSTOM', customCategory: 'Sports Day', title: 'Sports day', date: new Date('2026-12-25T00:00:00Z'), createdAt: new Date('2026-12-10T05:00:00Z') };
  const shown = { id: 'a1', category: 'CUSTOM', customCategory: 'Sports Day', title: 'Sports day', date: '2026-12-25', createdAt: ann.createdAt };

  it("the teacher's card lists the latest announcements by their date, as plain days, with the custom type", async () => {
    const findFirst = vi.fn().mockResolvedValue({ school: { id: 's1', name: 'S', board: 'CBSE', classes: [], mouStartDate: null, mouEndDate: null, programs: [], announcements: [ann] } });
    const prisma = { user: { findUniqueOrThrow: vi.fn().mockResolvedValue({ accountType: 'TEACHER' }) }, schoolMembership: { findFirst }, faculty: { findUnique: vi.fn().mockResolvedValue(null) } };
    const service = new SchoolsService(prisma as unknown as PrismaService, {} as AccessService, {} as FilesService, {} as ScheduleService);
    const out = await service.teacherDashboard({ userId: 'u1' } as never);
    expect(out.announcements).toEqual([shown]);
    expect(findFirst.mock.calls[0][0].include.school.include.announcements).toMatchObject({ orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], take: 5 });
  });

  it("the admin's card does the same", async () => {
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ id: 's1', name: 'S', classes: [], mouStartDate: null, mouEndDate: null, programs: [], announcements: [ann] });
    const prisma = { school: { findUniqueOrThrow }, schoolMembership: { findUnique: vi.fn().mockResolvedValue({ role: 'ADMIN', status: 'ACTIVE' }) } };
    const access = { assertAdmin: vi.fn().mockResolvedValue({ isOwner: true }) };
    const service = new SchoolsService(prisma as unknown as PrismaService, access as unknown as AccessService, {} as FilesService, { adminToday: vi.fn().mockResolvedValue([]) } as unknown as ScheduleService);
    const out = await service.dashboard({ userId: 'u1' } as never, 's1');
    expect(out.announcements).toEqual([shown]);
    expect(findUniqueOrThrow.mock.calls[0][0].include.announcements).toMatchObject({ orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], take: 5 });
  });
});
