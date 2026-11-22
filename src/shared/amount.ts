import { latinDigits } from './digits';

export type AmountUnit = 'rial' | 'toman';
function decimalUnits(value: string, precision: number) {
  const parts = /^(-?)(\d*)(?:\.(\d*))?$/.exec(value);
  if (!parts) return null;
  const [, sign, whole, fraction = ''] = parts;
  if ((!whole && !fraction) || fraction.length > precision) return null;
  return BigInt(sign + whole + fraction.padEnd(precision, '0'));
}

function decimalString(units: bigint, precision: number) {
  const digits = (units < 0n ? -units : units).toString().padStart(precision + 1, '0');
  const fraction = digits.slice(-precision).replace(/0+$/, '');
  return (units < 0n ? '-' : '') + digits.slice(0, -precision) + (fraction ? '.' + fraction : '');
}

/** Return the selected unit as an exact decimal string, including any fractional toman. */
export function amountInUnit(rials: string, unit: AmountUnit): string {
  const amount = decimalUnits(rials, 2);
  if (amount === null) throw new RangeError('Expected a decimal amount in rials.');
  return decimalString(amount, unit === 'toman' ? 3 : 2);
}

export function createAmountFormatter(locale: string, unit: AmountUnit) {
  const formatter = new Intl.NumberFormat(locale, {
    maximumFractionDigits: unit === 'toman' ? 3 : 2,
  });
  // Intl accepts an exact decimal string. The amount is constructed from BigInt above.
  return (rials: string) => formatter.format(amountInUnit(rials, unit) as `${number}`);
}

/** Parse a localized form value at the API's two-decimal rial precision. */
export function parseAmountInRials(value: string, unit: AmountUnit): string | null {
  const normalized = latinDigits(value.trim()).replace('٫', '.');
  const units = decimalUnits(normalized, unit === 'toman' ? 3 : 2);
  return units === null ? null : decimalString(units, 2);
}
