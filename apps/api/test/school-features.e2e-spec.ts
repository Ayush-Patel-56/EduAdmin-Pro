import { randomBytes, randomUUID } from 'node:crypto';
import { BadRequestException, type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashToken } from '../src/auth/tokens.js';
import { DigestService } from '../src/notifications/digest.service.js';
import { PrismaClient } from '../src/generated/prisma/client.js';

/**
 * Feature controls through the real app and database: a new school has every tool on;
 * only its owner can turn one off; then that tool's admin and teacher routes answer 403
 * FEATURE_DISABLED, other tools and other schools are untouched, the dashboards say what's
 * off, Recruitment drops the school, its student feedback links stop working, and turning
 * the tool back on restores it.
 */
describe('school feature controls (e2e)', () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  let app: INestApplication<App>;
  const id = () => randomUUID();
  const ids = { school: id(), other: id(), owner: id(), admin: id(), teacher: id(), program: id(), batch: id() };
  const cookies: Record<'owner' | 'admin' | 'teacher', string> = { owner: '', admin: '', teacher: '' };
  const linkToken = randomBytes(32).toString('base64url');
  const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  const http = () => request(app.getHttpServer());
  const as = (who: keyof typeof cookies) => ({ Cookie: `eduadmin_sid=${cookies[who]}` });

  beforeAll(async () => {
    const tag = ids.school.slice(0, 8);
    const user = (uid: string, name: string, accountType: 'ADMIN' | 'TEACHER') => ({ id: uid, email: `sf-${name}-${tag}@e2e.test`, passwordHash: 'x', fullName: name, accountType, emailVerified: true });
    await prisma.user.createMany({ data: [user(ids.owner, 'owner', 'ADMIN'), user(ids.admin, 'admin', 'ADMIN'), user(ids.teacher, 'teacher', 'TEACHER')] });
    await prisma.school.create({ data: { id: ids.school, name: `E2E SF ${tag}`, inviteCode: `SF-${tag}`, board: 'CBSE', createdById: ids.owner } });
    await prisma.school.create({ data: { id: ids.other, name: `E2E SF other ${tag}`, inviteCode: `SO-${tag}`, board: 'CBSE', createdById: ids.owner } });
    await prisma.schoolMembership.createMany({
      data: [
        { userId: ids.owner, schoolId: ids.school, role: 'ADMIN', status: 'ACTIVE' },
        { userId: ids.owner, schoolId: ids.other, role: 'ADMIN', status: 'ACTIVE' },
        { userId: ids.admin, schoolId: ids.school, role: 'ADMIN', status: 'ACTIVE' },
        { userId: ids.teacher, schoolId: ids.school, role: 'TEACHER', status: 'ACTIVE' },
      ],
    });
    await prisma.program.create({ data: { id: ids.program, schoolId: ids.school, name: 'JEE', isStandard: true, sortOrder: 1 } });
    await prisma.batch.create({ data: { id: ids.batch, schoolId: ids.school, programId: ids.program, name: 'B1', startDate: new Date('2026-04-01T00:00:00Z') } });
    await prisma.feedbackLink.create({ data: { schoolId: ids.school, batchId: ids.batch, token: linkToken, active: true } });
    for (const who of ['owner', 'admin', 'teacher'] as const) {
      const token = randomBytes(32).toString('base64url');
      cookies[who] = token;
      await prisma.session.create({ data: { userId: ids[who], tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 3_600_000) } });
    }

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
        exceptionFactory: (errors) => new BadRequestException(errors.flatMap((e) => Object.values(e.constraints ?? {}))[0] ?? 'Invalid request'),
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await prisma.school.deleteMany({ where: { id: { in: [ids.school, ids.other] } } });
    await prisma.user.deleteMany({ where: { id: { in: [ids.owner, ids.admin, ids.teacher] } } });
    await prisma.$disconnect();
  });

  it('a school starts with every tool on', async () => {
    const res = await http().get(`/api/schools/${ids.school}/features`).set(as('admin')).expect(200);
    expect(res.body).toEqual({ disabled: [] });
    await http().get(`/api/schools/${ids.school}/fees/structures`).set(as('admin')).expect(200);
  });

  it('only the owner can change them, and unknown tools are refused', async () => {
    await http().put(`/api/schools/${ids.school}/features`).set(as('admin')).send({ disabled: ['FEES'] }).expect(403);
    const bad = await http().put(`/api/schools/${ids.school}/features`).set(as('owner')).send({ disabled: ['TELEPORT'] }).expect(400);
    expect(bad.body.message).toBe('Unknown feature');
    // Not a list at all says so, rather than a size limit or "Unknown feature" (#132).
    for (const body of [{ disabled: 'FEES' }, {}]) {
      const notList = await http().put(`/api/schools/${ids.school}/features`).set(as('owner')).send(body).expect(400);
      expect(notList.body.message).toBe('disabled must be a list of features');
    }
    const res = await http()
      .put(`/api/schools/${ids.school}/features`)
      .set(as('owner'))
      .send({ disabled: ['FEEDBACK', 'FEES', 'RECRUITMENT', 'ATTENDANCE', 'FEES'] })
      .expect(200);
    expect(res.body).toEqual({ disabled: ['RECRUITMENT', 'FEES', 'ATTENDANCE', 'FEEDBACK'] });
  });

  it("a turned-off tool's admin and teacher routes answer 403 FEATURE_DISABLED", async () => {
    const fees = await http().get(`/api/schools/${ids.school}/fees/structures`).set(as('admin')).expect(403);
    expect(fees.body).toMatchObject({ code: 'FEATURE_DISABLED', feature: 'FEES', message: 'Fee Management is turned off for this school' });
    const attendance = await http().get(`/api/teacher/attendance/classes?date=${today}`).set(as('teacher')).expect(403);
    expect(attendance.body).toMatchObject({ code: 'FEATURE_DISABLED', feature: 'ATTENDANCE' });
  });

  it('other tools and other schools are untouched', async () => {
    await http().get(`/api/schools/${ids.school}/meetings`).set(as('admin')).expect(200);
    await http().get(`/api/schools/${ids.other}/fees/structures`).set(as('owner')).expect(200);
  });

  it("someone outside the school still gets the route's own answer, not the school's settings", async () => {
    const res = await http().get(`/api/schools/${ids.other}/fees/structures`).set(as('admin'));
    expect(res.status).toBe(404);
    expect(res.body.code).toBeUndefined();
  });

  it('both dashboards say what is off', async () => {
    const admin = await http().get(`/api/schools/${ids.school}/dashboard`).set(as('admin')).expect(200);
    expect(admin.body.school.disabledFeatures).toEqual(['RECRUITMENT', 'FEES', 'ATTENDANCE', 'FEEDBACK']);
    const teacher = await http().get('/api/teacher/dashboard').set(as('teacher')).expect(200);
    expect(teacher.body.school.disabledFeatures).toEqual(['RECRUITMENT', 'FEES', 'ATTENDANCE', 'FEEDBACK']);
  });

  it('Recruitment leaves the school out, and naming it is refused', async () => {
    const all = await http().get('/api/recruitment/requirements').set(as('owner')).expect(200);
    expect(JSON.stringify(all.body)).not.toContain(ids.school);
    const named = await http().get(`/api/recruitment/requirements?schoolId=${ids.school}`).set(as('owner')).expect(403);
    expect(named.body.code).toBe('FEATURE_DISABLED');
    await http().get(`/api/recruitment/requirements?schoolId=${ids.other}`).set(as('owner')).expect(200);
  });

  it("the school's student feedback links stop working", async () => {
    await http().get(`/api/public/feedback/${linkToken}`).expect(404);
  });

  it('the daily report digest leaves out a school that has Daily Reports off', async () => {
    const digest = app.get(DigestService);
    const day = new Date(`${today}T00:00:00Z`);
    const schools = async () => (await digest.build(ids.owner, day))?.admin.map((a) => a.school) ?? [];
    expect(await schools()).toEqual(expect.arrayContaining([`E2E SF ${ids.school.slice(0, 8)}`, `E2E SF other ${ids.school.slice(0, 8)}`]));
    await http().put(`/api/schools/${ids.school}/features`).set(as('owner')).send({ disabled: ['FEEDBACK', 'FEES', 'RECRUITMENT', 'ATTENDANCE', 'DAILY_REPORTS'] }).expect(200);
    expect(await schools()).toEqual([`E2E SF other ${ids.school.slice(0, 8)}`]);
  });

  it('turning a tool back on restores it', async () => {
    await http().put(`/api/schools/${ids.school}/features`).set(as('owner')).send({ disabled: [] }).expect(200);
    await http().get(`/api/schools/${ids.school}/fees/structures`).set(as('admin')).expect(200);
    await http().get(`/api/teacher/attendance/classes?date=${today}`).set(as('teacher')).expect(200);
    await http().get(`/api/public/feedback/${linkToken}`).expect(200);
  });
});
