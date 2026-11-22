import { expect, it } from 'vitest';
import { amountInUnit, createAmountFormatter, parseAmountInRials } from './amount';

it('preserves fractional tomans and amounts larger than safe integers', () => {
  expect(amountInUnit('12345', 'rial')).toBe('12345');
  expect(amountInUnit('12345', 'toman')).toBe('1234.5');
  expect(amountInUnit('-5', 'toman')).toBe('-0.5');
  expect(amountInUnit('240000000', 'toman')).toBe('24000000');
  expect(createAmountFormatter('en', 'toman')('900719925474099993')).toBe(
    '90,071,992,547,409,999.3',
  );
  expect(createAmountFormatter('fa-u-nu-arabext', 'toman')('12345')).toBe('۱٬۲۳۴٫۵');
});

it('parses localized entries at two decimal places of rial precision', () => {
  expect(parseAmountInRials('۱۲۳٫۵', 'toman')).toBe('1235');
  expect(parseAmountInRials('٩٠٠٧١٩٩٢٥٤٧٤٠٩٩٩٩٫٣', 'toman')).toBe('900719925474099993');
  expect(parseAmountInRials('00015', 'rial')).toBe('15');
  expect(parseAmountInRials('12.3', 'rial')).toBe('12.3');
  expect(parseAmountInRials('-۱۲٫۳۴۵', 'toman')).toBe('-123.45');
  expect(amountInUnit('-123.45', 'toman')).toBe('-12.345');
  expect(parseAmountInRials('12.345', 'rial')).toBeNull();
  expect(parseAmountInRials('12.3456', 'toman')).toBeNull();
  expect(parseAmountInRials('1,234.5', 'toman')).toBeNull();
});
