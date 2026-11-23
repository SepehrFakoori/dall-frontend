import { useState, type FormEvent } from 'react';
import { DatePicker } from '../../shared/date-picker';
import { useLocale } from '../../shared/preferences';
import { Button, Field } from '../../shared/ui';
import type { CheckFilters } from './model';

type FilterOption = { id: number; label: string };

export function CheckFilterForm({
  types,
  statuses,
  onApply,
}: {
  types: FilterOption[];
  statuses: FilterOption[];
  onApply: (filters: CheckFilters) => void;
}) {
  const { t } = useLocale();
  const [dates, setDates] = useState<Pick<CheckFilters, 'dateFrom' | 'dateTo'>>({});
  const [invalidRange, setInvalidRange] = useState(false);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const { dateFrom, dateTo } = dates;
    if (dateFrom && dateTo && dateTo < dateFrom) {
      setInvalidRange(true);
      const endField = form.elements.namedItem('dateTo');
      if (endField instanceof HTMLButtonElement) endField.focus();
      return;
    }

    const type = Number(values.get('type'));
    const status = Number(values.get('status'));
    onApply({
      ...(type ? { types: [type] } : {}),
      ...(status ? { statuses: [status] } : {}),
      ...(dateFrom ? { dateFrom } : {}),
      ...(dateTo ? { dateTo } : {}),
    });
  }

  return (
    <form
      className="check-filters"
      aria-label={t('checkFilters')}
      onSubmit={apply}
      onReset={() => {
        setDates({});
        setInvalidRange(false);
        onApply({});
      }}
    >
      {(
        [
          { name: 'type', label: 'checkType', all: 'allCheckTypes', options: types },
          { name: 'status', label: 'status', all: 'allCheckStatuses', options: statuses },
        ] as const
      ).map(({ name, label, all, options }) => (
        <Field key={name} label={t(label)}>
          {(props) => (
            <select {...props} name={name} disabled={!options.length}>
              <option value="">{t(all)}</option>
              {options.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
      ))}
      {(
        [
          { name: 'dateFrom', label: 'dueDateFrom' },
          { name: 'dateTo', label: 'dueDateTo' },
        ] as const
      ).map(({ name, label }) => (
        <Field
          key={name}
          label={t(label)}
          error={name === 'dateTo' && invalidRange ? t('invalidDueDateRange') : undefined}
        >
          {(props) => (
            <DatePicker
              {...props}
              name={name}
              label={t(label)}
              value={dates[name]}
              onChange={(date) => {
                setDates((current) => ({ ...current, [name]: date }));
                setInvalidRange(false);
              }}
            />
          )}
        </Field>
      ))}
      <div className="button-group check-filter-actions">
        <Button type="submit" variant="secondary">
          {t('applyFilters')}
        </Button>
        <Button type="reset" variant="ghost">
          {t('clearFilters')}
        </Button>
      </div>
    </form>
  );
}
