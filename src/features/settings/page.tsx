import { Icon } from '../../shared/icon';
import { useAmounts } from '../../shared/amount-preference';
import { useLocale, type Preferences } from '../../shared/preferences';
import { Field, PageHeader } from '../../shared/ui';

const exampleDate = '2026-11-16';
const exampleTimestamp = '2026-11-16T08:30:00Z';
const themeOptions = [
  { value: 'light', icon: 'sun-1' },
  { value: 'dark', icon: 'moon' },
  { value: 'system', icon: 'monitor' },
] as const;

export function Component() {
  const { t, preferences, update, date, timestamp } = useLocale();
  const { unit, setUnit, formatAmount } = useAmounts();
  const select = <K extends keyof Preferences>(
    key: K,
    options: { value: Preferences[K]; label: string }[],
  ) => (
    <Field label={t(key)}>
      {(props) => (
        <select
          {...props}
          value={preferences[key]}
          onChange={(e) => update({ [key]: e.target.value })}
        >
          {options.map((option) => (
            <option key={String(option.value)} value={String(option.value)}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
  return (
    <>
      <PageHeader title={t('preferences')} description={t('preferencesIntro')} />
      <div className="settings-stack">
        <section className="panel settings-section">
          <div className="settings-title">
            <Icon name="color-swatch" size={20} />
            <div>
              <h2>{t('appearance')}</h2>
              <p>{t('appearanceHint')}</p>
            </div>
          </div>
          <fieldset className="theme-options">
            <legend>{t('theme')}</legend>
            {themeOptions.map(({ value, icon }) => (
              <label key={value} className={preferences.theme === value ? 'selected' : ''}>
                <input
                  type="radio"
                  name="theme"
                  checked={preferences.theme === value}
                  onChange={() => update({ theme: value })}
                />
                <Icon name={icon} size={22} />
                <span>{t(value)}</span>
              </label>
            ))}
          </fieldset>
          {select('density', [
            { value: 'comfortable', label: t('comfortable') },
            { value: 'compact', label: t('compact') },
          ])}
        </section>
        <section className="panel settings-section">
          <div className="settings-title">
            <Icon name="global" size={20} />
            <div>
              <h2>{t('regional')}</h2>
              <p>{t('regionalHint')}</p>
            </div>
          </div>
          <div className="form-grid">
            {select('language', [
              { value: 'en', label: 'English' },
              { value: 'fa', label: 'فارسی' },
            ])}
            {select(
              'timezone',
              ['Asia/Tehran', 'UTC', 'Europe/London', 'America/New_York'].map((value) => ({
                value,
                label: value,
              })),
            )}
            <Field label={t('currency')}>
              {(props) => (
                <select
                  {...props}
                  value={unit}
                  onChange={(event) => setUnit(event.target.value === 'toman' ? 'toman' : 'rial')}
                >
                  <option value="rial">{t('rial')}</option>
                  <option value="toman">{t('toman')}</option>
                </select>
              )}
            </Field>
            {select('calendar', [
              { value: 'gregory', label: t('gregory') },
              { value: 'persian', label: t('persian') },
            ])}
            {select('numbering', [
              { value: 'latn', label: t('latn') },
              { value: 'arabext', label: t('arabext') },
            ])}
          </div>
          <div className="format-preview">
            <h3>{t('preview')}</h3>
            <dl>
              <div>
                <dt>{t('date')}</dt>
                <dd>
                  <time dateTime={exampleDate}>{date(exampleDate)}</time>
                </dd>
              </div>
              <div>
                <dt>{t('amount')}</dt>
                <dd>
                  <bdi>{formatAmount('12345')}</bdi>
                </dd>
              </div>
              <div>
                <dt>{t('time')}</dt>
                <dd>
                  <time dateTime={exampleTimestamp}>{timestamp(exampleTimestamp)}</time>
                </dd>
              </div>
            </dl>
          </div>
          <p className="muted">{t('preferencesSaved')}</p>
        </section>
      </div>
    </>
  );
}
