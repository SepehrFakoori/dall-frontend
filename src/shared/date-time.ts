import { Temporal } from 'temporal-polyfill/full';
import { latinDigits } from './digits';

export type Calendar = 'gregory' | 'persian';
export type NumberingSystem = 'latn' | 'arabext';
type DateTimePreferences = { calendar: Calendar; timezone: string };

const datePattern = /^(-?\d{4})([/-])(\d{1,2})\2(\d{1,2})$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,9})?)?$/;

function parseCalendarDate(value: string, calendar: Calendar) {
  const parts = datePattern.exec(latinDigits(value.trim()));
  if (!parts) return null;
  const [, year, , month, day] = parts;
  try {
    const date = Temporal.PlainDate.from(
      { calendar, year: Number(year), month: Number(month), day: Number(day) },
      { overflow: 'reject' },
    ).withCalendar('iso8601');
    return date.year >= 1 && date.year <= 9999 ? date : null;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** A calendar date has no time or offset. Serialize only its ISO calendar equivalent. */
export function toApiDate(value: string, calendar: Calendar): string | null {
  return parseCalendarDate(value, calendar)?.toString() ?? null;
}

/** Resolve a local wall-clock date and time to an exact UTC instant for an API write. */
export function toUtcTimestamp(
  localDate: string,
  localTime: string,
  { calendar, timezone }: DateTimePreferences,
): string | null {
  const date = parseCalendarDate(localDate, calendar);
  const time = latinDigits(localTime.trim());
  if (!date || !timePattern.test(time)) return null;
  try {
    const utc = date
      .toPlainDateTime(time)
      .toZonedDateTime(timezone, { disambiguation: 'reject' })
      .toInstant()
      .toString();
    return /^\d{4}-/.test(utc) && !utc.startsWith('0000-') ? utc : null;
  } catch (error) {
    // Both skipped and repeated wall-clock times require a different input.
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** The native Gregorian date input requires an ISO value irrespective of the UI numbering. */
export function dateInputValue(isoDate: string, calendar: Calendar, numbering: NumberingSystem) {
  if (calendar === 'gregory') return isoDate;
  const { year, month, day } = Temporal.PlainDate.from(isoDate).withCalendar(calendar);
  const part = new Intl.NumberFormat('en', {
    numberingSystem: numbering,
    minimumIntegerDigits: 2,
    useGrouping: false,
  });
  const formattedYear = new Intl.NumberFormat('en', {
    numberingSystem: numbering,
    minimumIntegerDigits: 4,
    useGrouping: false,
  }).format(Math.abs(year));
  return `${year < 0 ? '-' : ''}${formattedYear}/${part.format(month)}/${part.format(day)}`;
}

export function formatApiDate(isoDate: string, locale: string, calendar: Calendar) {
  return Temporal.PlainDate.from(isoDate)
    .withCalendar(calendar)
    .toLocaleString(locale, { calendar, dateStyle: 'medium' });
}

export function formatApiTimestamp(
  value: string,
  locale: string,
  { calendar, timezone }: DateTimePreferences,
) {
  return Temporal.Instant.from(value)
    .toZonedDateTimeISO(timezone)
    .withCalendar(calendar)
    .toLocaleString(locale, { calendar, dateStyle: 'medium', timeStyle: 'short' });
}
