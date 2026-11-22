import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { signIn } from './sign-in';

test('persists regional settings and closes the mobile navigation after selection', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.goto('/settings');
  await page.getByRole('combobox', { name: 'Interface language' }).selectOption('fa');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByRole('radio', { name: 'تیره', exact: true }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('combobox', { name: 'تقویم', exact: true }).selectOption('persian');
  await page.getByRole('combobox', { name: 'زبان رابط', exact: true }).selectOption('en');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Calendar', exact: true })).toHaveValue(
    'persian',
  );

  const trigger = page.getByRole('button', { name: 'Open navigation' });
  await trigger.click();
  const navigation = page.getByRole('dialog');
  await expect(navigation).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await navigation.getByRole('link', { name: 'People', exact: true }).click();
  await expect(navigation).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'People', level: 1 })).toBeVisible();
});

for (const width of [390, 1440]) {
  test(`workspace screens are accessible in both languages and themes at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 1000 });
    await signIn(page);
    for (const language of ['en', 'fa']) {
      for (const theme of ['light', 'dark']) {
        await page.evaluate(
          (preferences) => localStorage.setItem('dall.preferences', JSON.stringify(preferences)),
          { language, theme },
        );
        for (const route of ['/', '/people', '/people/new', '/settings']) {
          await page.goto(route);
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          await expect(page.locator('html')).toHaveAttribute('lang', language);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          const scenario = `${route} at ${width}px with ${language} and ${theme}`;
          expect((await new AxeBuilder({ page }).analyze()).violations, scenario).toEqual([]);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            scenario,
          ).toBe(true);
        }
      }
    }
  });
}
