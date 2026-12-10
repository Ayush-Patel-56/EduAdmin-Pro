import { outsideBatch } from './batch-span.js';

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const today = d('2026-12-10');

describe('outsideBatch', () => {
  it('a day from the start date up to the end date is fine', () => {
    expect(outsideBatch(d('2026-04-01'), { startDate: d('2026-04-01'), endDate: d('2027-03-31') }, today)).toBeNull();
    expect(outsideBatch(d('2027-03-31'), { startDate: d('2026-04-01'), endDate: d('2027-03-31') }, today)).toBeNull();
    expect(outsideBatch(d('2030-01-01'), { startDate: d('2026-04-01'), endDate: null }, today)).toBeNull();
  });

  it('before the start: "started" for a batch already running, "starts" for one still to come', () => {
    expect(outsideBatch(d('2026-03-31'), { startDate: d('2026-04-01'), endDate: null }, today)).toBe('This batch started on 1 Apr 2026; pick a day from then');
    expect(outsideBatch(d('2026-12-10'), { startDate: d('2026-12-28'), endDate: null }, today)).toBe('This batch starts on 28 Dec 2026; pick a day from then');
  });

  it('after the end: "ended" once it is over, "ends" while it still runs', () => {
    expect(outsideBatch(d('2026-10-01'), { startDate: d('2026-04-01'), endDate: d('2026-09-30') }, today)).toBe('This batch ended on 30 Sept 2026; pick a day up to then');
    expect(outsideBatch(d('2027-01-05'), { startDate: d('2026-04-01'), endDate: d('2026-12-31') }, today)).toBe('This batch ends on 31 Dec 2026; pick a day up to then');
  });
});
