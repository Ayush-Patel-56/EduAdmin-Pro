import { Injectable } from '@nestjs/common';
import { AccessService } from '../academic/access.service.js';
import type { AuthContext } from '../auth/session.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FEATURES, FeatureDisabledException, type SchoolFeature } from './school-features.js';

/** Which optional tools each school has turned off, and the checks that enforce it. */
@Injectable()
export class SchoolFeaturesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  /** What's turned off at the school. Any active admin of it may look. */
  async get(auth: AuthContext, schoolId: string) {
    await this.access.assertAdmin(auth.userId, schoolId);
    const school = await this.prisma.school.findUniqueOrThrow({ where: { id: schoolId }, select: { disabledFeatures: true } });
    return { disabled: inOrder(school.disabledFeatures) };
  }

  /** Replaces the set of turned-off tools. Only the school's owner may, like editing the school. */
  async update(auth: AuthContext, schoolId: string, disabled: SchoolFeature[]) {
    await this.access.assertOwner(auth.userId, schoolId);
    const school = await this.prisma.school.update({
      where: { id: schoolId },
      data: { disabledFeatures: inOrder(disabled) },
      select: { disabledFeatures: true },
    });
    return { disabled: school.disabledFeatures };
  }

  /**
   * What's turned off where this request acts: the :schoolId school if the caller is an active
   * member of it, otherwise (a /teacher route) the teacher's school, picked the way
   * AccessService.teacherScope picks it. Null when there's no such school, so the route's own
   * checks answer as they always have (404, 403), and nothing leaks about other schools.
   */
  async disabledFor(userId: string, schoolId: string | undefined): Promise<SchoolFeature[] | null> {
    if (schoolId) {
      const membership = await this.prisma.schoolMembership.findUnique({
        where: { userId_schoolId: { userId, schoolId } },
        select: { status: true, school: { select: { disabledFeatures: true } } },
      });
      return membership?.status === 'ACTIVE' ? membership.school.disabledFeatures : null;
    }
    const membership = await this.prisma.schoolMembership.findFirst({
      where: { userId, role: 'TEACHER', status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
      select: { school: { select: { disabledFeatures: true } } },
    });
    return membership?.school.disabledFeatures ?? null;
  }

  /** Of these schools, the ones that have the tool on. */
  async enabledAmong(schoolIds: string[], feature: SchoolFeature) {
    if (schoolIds.length === 0) return [];
    const off = await this.prisma.school.findMany({
      where: { id: { in: schoolIds }, disabledFeatures: { has: feature } },
      select: { id: true },
    });
    const offIds = new Set(off.map((s) => s.id));
    return schoolIds.filter((id) => !offIds.has(id));
  }

  /** Throws FEATURE_DISABLED if the school has the tool turned off. */
  async assertEnabled(schoolId: string, feature: SchoolFeature) {
    const school = await this.prisma.school.findUnique({ where: { id: schoolId }, select: { disabledFeatures: true } });
    if (school?.disabledFeatures.includes(feature)) throw new FeatureDisabledException(feature);
  }
}

/** Without repeats, in the catalog's order, so the stored list doesn't depend on click order. */
export function inOrder(features: SchoolFeature[]): SchoolFeature[] {
  const set = new Set(features);
  return FEATURES.filter((f) => set.has(f));
}
