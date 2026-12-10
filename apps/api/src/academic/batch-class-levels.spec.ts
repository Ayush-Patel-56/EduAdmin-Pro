import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { schoolClassLevels } from './academic-options.js';
import type { BatchDto } from './academic.dto.js';
import { BatchesService } from './batches.service.js';

describe('schoolClassLevels', () => {
  it("turns the school's grades into batch class levels, in order", () => {
    expect(schoolClassLevels(['8th', '9th', '10th', '11th', '12th'])).toEqual([8, 9, 10, 11, 12]);
    expect(schoolClassLevels(['12th', '6th', '11th'])).toEqual([6, 11, 12]);
  });

  it('classes that are not a grade (12th Pass, Repeater) give no batch level', () => {
    expect(schoolClassLevels(['11th', '12th', '12th Pass', 'Repeater'])).toEqual([11, 12]);
    expect(schoolClassLevels(['12th Pass'])).toEqual([]);
  });
});

describe("BatchesService: a batch's class is one of the school's classes", () => {
  const build = (current: { classLevel: number | null } | null = null) => {
    const tx = { batch: { create: vi.fn().mockResolvedValue({ id: 'b1' }), update: vi.fn() }, $queryRaw: vi.fn().mockResolvedValue([{}]) };
    const prisma = {
      school: { findUniqueOrThrow: vi.fn().mockResolvedValue({ classes: ['8th', '9th', '10th', '11th', '12th'] }) },
      program: { findFirst: vi.fn().mockResolvedValue({ id: 'p1', name: 'JEE' }) },
      batch: {
        findFirst: vi
          .fn()
          // update() first finds the batch being edited, then checks for a name clash.
          .mockImplementation(({ where }: { where: { id?: unknown } }) =>
            Promise.resolve(typeof where.id === 'string' && current ? { id: 'b1', programId: 'p1', coordinatorId: null, ...current } : null),
          ),
      },
      faculty: { findFirst: vi.fn() },
      $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    return { tx, prisma, batches: new BatchesService(prisma as unknown as PrismaService) };
  };
  const dto = (classLevel: number | null) => ({ name: 'Batch 1', programId: 'p1', startDate: '2026-04-01', capacity: 60, classLevel }) as BatchDto;

  it("creates a batch in one of the school's classes", async () => {
    const { tx, batches } = build();
    await batches.create('s1', dto(9));
    expect(tx.batch.create.mock.calls[0][0].data).toMatchObject({ classLevel: 9 });
  });

  it("refuses a class the school doesn't have, naming the ones it does", async () => {
    const { tx, batches } = build();
    const err = await batches.create('s1', dto(6)).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect((err as Error).message).toBe("Class 6 isn't one of this school's classes (Class 8 to Class 12)");
    expect(tx.batch.create).not.toHaveBeenCalled();
  });

  it('a batch without a class level is fine, and needs no lookup', async () => {
    const { prisma, batches } = build();
    await batches.create('s1', dto(null));
    expect(prisma.school.findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it("editing a batch keeps its class even if the school no longer offers it, but can't move it to another one outside", async () => {
    const { tx, batches } = build({ classLevel: 7 });
    await batches.update('s1', 'b1', dto(7));
    expect(tx.batch.update.mock.calls[0][0].data).toMatchObject({ classLevel: 7 });
    await expect(batches.update('s1', 'b1', dto(6))).rejects.toThrow("Class 6 isn't one of this school's classes");
  });
});
