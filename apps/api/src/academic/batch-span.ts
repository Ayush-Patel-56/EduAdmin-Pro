import { istToday } from '../common/dates.js';

export type BatchSpan = { startDate: Date; endDate: Date | null };

const dayLabel = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Why `date` is outside the days the batch runs (from its start date, up to
 * its end date if it has one), or null when it is inside. The tense follows
 * today, so a batch that hasn't begun "starts on", never "started on", a
 * day still to come.
 */
export function outsideBatch(date: Date, batch: BatchSpan, today: Date = istToday()): string | null {
  if (date < batch.startDate) {
    return `This batch ${batch.startDate > today ? 'starts' : 'started'} on ${dayLabel.format(batch.startDate)}; pick a day from then`;
  }
  if (batch.endDate && date > batch.endDate) {
    return `This batch ${batch.endDate >= today ? 'ends' : 'ended'} on ${dayLabel.format(batch.endDate)}; pick a day up to then`;
  }
  return null;
}

/** A Prisma filter for batches running on `date`. */
export const runningOn = (date: Date) => ({
  startDate: { lte: date },
  OR: [{ endDate: null }, { endDate: { gte: date } }],
});
