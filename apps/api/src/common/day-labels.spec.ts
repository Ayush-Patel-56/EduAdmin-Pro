import { formatDayLabel, formatLongDayLabel } from './dates.js';

describe('day labels', () => {
  it('writes calendar dates the way the web app does, with Sep for September', () => {
    expect(formatDayLabel(new Date('2026-09-30T00:00:00Z'))).toBe('30 Sep 2026');
    expect(formatDayLabel(new Date('2026-10-01T00:00:00Z'))).toBe('1 Oct 2026');
    expect(formatLongDayLabel(new Date('2026-10-01T00:00:00Z'))).toBe('Thursday, 1 October 2026');
  });
});
