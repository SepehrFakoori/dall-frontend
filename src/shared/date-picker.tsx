import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Popover } from 'radix-ui';
import { Temporal } from 'temporal-polyfill/full';
import { Icon } from './icon';
import { useLocale } from './preferences';
import { Button } from './ui';

export function DatePicker({
  id,
  name,
  label,
  value,
  onChange,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
}: {
  id: string;
  name: string;
  label: string;
  value?: string;
  onChange: (date?: string) => void;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}) {
  const {
    t,
    date,
    locale,
    preferences: { calendar, language, timezone },
  } = useLocale();
  const today = Temporal.Now.plainDateISO(timezone);
  const [open, setOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState(value ?? today.toString());
  const day = Temporal.PlainDate.from(selectedDay).withCalendar(calendar);
  const month = day.with({ day: 1 });
  const weekStart = calendar === 'persian' ? 6 : 7;
  const weekdayIndex = (weekday: number) => (weekday + 7 - weekStart) % 7;
  const leadingDays = weekdayIndex(month.dayOfWeek);
  const weeks = Math.ceil((month.daysInMonth + leadingDays) / 7);
  const numeral = new Intl.NumberFormat(locale, { useGrouping: false });
  const dayButton = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);

  useLayoutEffect(() => {
    if (moveFocus.current) {
      dayButton.current?.focus();
      moveFocus.current = false;
    }
  }, [selectedDay]);

  function setDay(value: Temporal.PlainDate, focus = false) {
    const iso = value.withCalendar('iso8601');
    if (iso.year < 1 || iso.year > 9999) return;
    if (iso.toString() === selectedDay) return;
    moveFocus.current = focus;
    setSelectedDay(iso.toString());
  }

  function onDayKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    let next: Temporal.PlainDate;
    const rtl = language === 'fa';
    switch (event.key) {
      case 'ArrowLeft':
        next = day.add({ days: rtl ? 1 : -1 });
        break;
      case 'ArrowRight':
        next = day.add({ days: rtl ? -1 : 1 });
        break;
      case 'ArrowUp':
        next = day.subtract({ weeks: 1 });
        break;
      case 'ArrowDown':
        next = day.add({ weeks: 1 });
        break;
      case 'Home':
        next = day.subtract({ days: weekdayIndex(day.dayOfWeek) });
        break;
      case 'End':
        next = day.add({ days: 6 - weekdayIndex(day.dayOfWeek) });
        break;
      case 'PageUp':
        next = event.shiftKey ? day.subtract({ years: 1 }) : day.subtract({ months: 1 });
        break;
      case 'PageDown':
        next = event.shiftKey ? day.add({ years: 1 }) : day.add({ months: 1 });
        break;
      default:
        return;
    }
    event.preventDefault();
    setDay(next, true);
  }

  function choose(date?: string) {
    onChange(date);
    setOpen(false);
  }

  const formatMonth = (date: Temporal.PlainDate) => date.toLocaleString(locale, { month: 'long' });
  const monthLabel = month.toLocaleString(locale, { month: 'long', year: 'numeric' });
  const valueId = `${id}-value`;
  const description = [value ? valueId : undefined, describedBy].filter(Boolean).join(' ');

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setSelectedDay(value ?? today.toString());
        setOpen(next);
      }}
    >
      <Popover.Trigger asChild>
        <Button
          id={id}
          name={name}
          type="button"
          variant="secondary"
          className="date-picker-trigger"
          aria-describedby={description || undefined}
          aria-invalid={invalid}
        >
          <bdi id={valueId}>{value ? date(value) : t('chooseDate')}</bdi>
          <Icon name="arrow-down-1" size={16} />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="date-picker"
          aria-label={label}
          align="start"
          sideOffset={6}
          collisionPadding={8}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            dayButton.current?.focus();
          }}
        >
          <div className="date-picker-header">
            <Button
              type="button"
              variant="ghost"
              aria-label={t('previousMonth')}
              onClick={() => setDay(day.subtract({ months: 1 }))}
            >
              <Icon name="arrow-left-2" size={16} className="directional" />
            </Button>
            <select
              aria-label={t('calendarMonth')}
              value={day.month}
              onChange={(event) => setDay(day.with({ month: Number(event.target.value) }))}
            >
              {Array.from({ length: day.monthsInYear }, (_, index) => (
                <option key={index + 1} value={index + 1}>
                  {formatMonth(month.with({ month: index + 1 }))}
                </option>
              ))}
            </select>
            <select
              aria-label={t('calendarYear')}
              value={day.year}
              onChange={(event) => setDay(day.with({ year: Number(event.target.value) }))}
            >
              {Array.from({ length: 21 }, (_, index) => {
                const year = day.year + index - 10;
                return (
                  <option key={year} value={year}>
                    {numeral.format(year)}
                  </option>
                );
              })}
            </select>
            <Button
              type="button"
              variant="ghost"
              aria-label={t('nextMonth')}
              onClick={() => setDay(day.add({ months: 1 }))}
            >
              <Icon name="arrow-right-1" size={16} className="directional" />
            </Button>
          </div>
          <span className="sr-only" aria-live="polite">
            {monthLabel}
          </span>
          <div role="grid" aria-label={monthLabel} className="date-picker-grid">
            <div role="row">
              {Array.from({ length: 7 }, (_, index) => {
                const weekday = month.add({ days: index - leadingDays });
                return (
                  <span
                    key={index}
                    role="columnheader"
                    aria-label={weekday.toLocaleString(locale, { weekday: 'long' })}
                  >
                    {weekday.toLocaleString(locale, { weekday: 'short' })}
                  </span>
                );
              })}
            </div>
            {Array.from({ length: weeks }, (_, week) => (
              <div key={week} role="row">
                {Array.from({ length: 7 }, (_, column) => {
                  const number = 7 * week + column + 1 - leadingDays;
                  if (number < 1 || number > month.daysInMonth)
                    return <span key={column} role="gridcell" />;
                  const iso = month.with({ day: number }).withCalendar('iso8601').toString();
                  return (
                    <div key={column} role="gridcell" aria-selected={value === iso}>
                      <button
                        ref={selectedDay === iso ? dayButton : undefined}
                        type="button"
                        tabIndex={selectedDay === iso ? 0 : -1}
                        aria-label={date(iso)}
                        aria-current={iso === today.toString() ? 'date' : undefined}
                        data-date={iso}
                        onKeyDown={onDayKeyDown}
                        onClick={() => choose(iso)}
                      >
                        {numeral.format(number)}
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {value && (
            <Button
              type="button"
              variant="ghost"
              className="date-picker-clear"
              onClick={() => choose()}
            >
              {t('clearDate')}
            </Button>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
