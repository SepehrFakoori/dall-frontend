import type { Page } from '@playwright/test';

export async function pickDate(
  page: Page,
  label: string,
  year: number,
  month: number,
  iso: string,
) {
  await page.getByLabel(label, { exact: true }).click();
  const calendar = page.getByRole('dialog', { name: label });
  await calendar.getByRole('combobox', { name: /^(Year|سال)$/ }).selectOption(String(year));
  await calendar.getByRole('combobox', { name: /^(Month|ماه)$/ }).selectOption(String(month));
  await calendar.locator(`button[data-date="${iso}"]`).click();
}
