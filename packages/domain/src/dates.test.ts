import { describe, expect, it } from 'vitest';
import { addDays, fromDayNumber, isDay, toDayNumber } from './dates.ts';

describe('dates', () => {
  it('round-trips day numbers', () => {
    expect(toDayNumber('1970-01-01')).toBe(0);
    expect(fromDayNumber(0)).toBe('1970-01-01');
    expect(fromDayNumber(toDayNumber('2026-12-14'))).toBe('2026-12-14');
    expect(fromDayNumber(toDayNumber('1969-12-31'))).toBe('1969-12-31');
  });

  it('adds days across months, years and leap days', () => {
    expect(addDays('2026-12-14', 32)).toBe('2027-01-15');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('validates days', () => {
    expect(isDay('2026-12-14')).toBe(true);
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('2026-13-01')).toBe(false);
    expect(isDay('14.12.2026')).toBe(false);
    expect(() => toDayNumber('x')).toThrow('Not a day');
  });
});
