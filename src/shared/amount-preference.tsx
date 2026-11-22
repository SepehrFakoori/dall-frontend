import { createContext, useContext, useState, type ReactNode } from 'react';
import { createAmountFormatter, type AmountUnit } from './amount';
import { useLocale } from './preferences';

const AmountPreference = createContext<{
  unit: AmountUnit;
  setUnit: (unit: AmountUnit) => void;
} | null>(null);

function readUnit(key: string): AmountUnit {
  try {
    return localStorage.getItem(key) === 'toman' ? 'toman' : 'rial';
  } catch {
    return 'rial';
  }
}

export function AmountPreferenceProvider({
  accountId,
  children,
}: {
  accountId: string;
  children: ReactNode;
}) {
  const storageKey = `dall.amount-unit.${accountId}`;
  const [unit, setUnit] = useState(() => readUnit(storageKey));
  function updateUnit(next: AmountUnit) {
    setUnit(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      /* Keep the preference available for this session if storage is unavailable. */
    }
  }
  return (
    <AmountPreference.Provider value={{ unit, setUnit: updateUnit }}>
      {children}
    </AmountPreference.Provider>
  );
}

export function useAmounts() {
  const preference = useContext(AmountPreference);
  const { t, locale } = useLocale();
  if (!preference) throw new Error('AmountPreferenceProvider is required');
  const { unit, setUnit } = preference;
  const formatValue = createAmountFormatter(locale, unit);
  const formatAmount = (rials: string) =>
    t('amountWithUnit', { amount: formatValue(rials), unit: t(unit) });
  return { unit, setUnit, formatAmount };
}
