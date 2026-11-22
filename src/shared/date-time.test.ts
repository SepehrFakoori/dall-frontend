import { describe, expect, it } from 'vitest';
import {
  dateInputValue,
  formatApiDate,
  formatApiTimestamp,
  toApiDate,
  toUtcTimestamp,
} from './date-time';

describe('date-only values', () => {
  it('round-trips Gregorian and Solar Hijri dates with localized digits', () => {
    expect(toApiDate('2026-03-21', 'gregory')).toBe('2026-03-21');
    expect(toApiDate('۱۴۰۵/۰۱/۰۱', 'persian')).toBe('2026-03-21');
    expect(toApiDate('١٤٠٥/١/١', 'persian')).toBe('2026-03-21');
    expect(dateInputValue('2026-03-21', 'persian', 'arabext')).toBe('۱۴۰۵/۰۱/۰۱');
    expect(dateInputValue('2026-03-21', 'gregory', 'arabext')).toBe('2026-03-21');
    expect(toApiDate(dateInputValue('0001-01-01', 'persian', 'arabext'), 'persian')).toBe(
      '0001-01-01',
    );
    expect(formatApiDate('2026-03-21', 'fa-u-ca-persian-nu-arabext', 'persian')).toContain(
      '۱ فروردین ۱۴۰۵',
    );
  });

  it('rejects overflow and validates leap days in the selected calendar', () => {
    expect(toApiDate('1403/12/30', 'persian')).toBe('2025-03-20');
    expect(toApiDate('1404/12/30', 'persian')).toBeNull();
    expect(toApiDate('2025-02-29', 'gregory')).toBeNull();
    expect(toApiDate('2024-02-29', 'gregory')).toBe('2024-02-29');
    expect(toApiDate('1405/01-01', 'persian')).toBeNull();
  });
});

describe('UTC timestamps', () => {
  it('converts a local date and time to UTC across midnight and preserves fractional seconds', () => {
    const prefs = { calendar: 'persian', timezone: 'Asia/Tehran' } as const;
    const expectedUtc = '2026-03-20T20:45:00.123456Z';
    expect(toUtcTimestamp('۱۴۰۵/۰۱/۰۱', '۰۰:۱۵:۰۰.۱۲۳۴۵۶', prefs)).toBe(expectedUtc);
    expect(formatApiTimestamp(expectedUtc, 'fa-u-nu-arabext', prefs)).toMatch(
      /۱ فروردین ۱۴۰۵.*۰:۱۵/,
    );
    expect(
      formatApiTimestamp('2026-03-20T20:45:00+00:00', 'en-u-ca-gregory', {
        calendar: 'gregory',
        timezone: 'America/New_York',
      }),
    ).toMatch(/Mar 20, 2026.*4:45/);
  });

  it('rejects skipped or repeated local times and requires an offset on incoming timestamps', () => {
    const prefs = { calendar: 'gregory', timezone: 'America/New_York' } as const;
    expect(toUtcTimestamp('2026-03-08', '02:30', prefs)).toBeNull();
    expect(toUtcTimestamp('2026-11-01', '01:30', prefs)).toBeNull();
    expect(toUtcTimestamp('2026-11-01', '03:30', prefs)).toBe('2026-11-01T08:30:00Z');
    expect(toUtcTimestamp('2026-11-01', '03:30Z', prefs)).toBeNull();
    expect(() => formatApiTimestamp('2026-11-01T03:30:00', 'en-u-ca-gregory', prefs)).toThrow(
      RangeError,
    );
  });
});
