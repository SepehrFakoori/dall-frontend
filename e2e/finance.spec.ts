import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { pickDate } from './date-picker';
import { signIn } from './sign-in';

test('manages bank accounts and keeps received and issued checks distinct', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByLabel('Calendar', { exact: true }).selectOption('gregory');
  await page.getByRole('link', { name: 'Bank accounts', exact: true }).click();
  await page.getByRole('link', { name: 'Add bank account' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByLabel('Bank name')).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Bank name').fill('Test Bank');
  await page.getByLabel('Account number').fill('00002741');
  await page.getByLabel('IBAN').fill('120000000000000000002741');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('row', { name: /Test Bank.*00002741/ })).toBeVisible();
  await page.getByRole('button', { name: 'Actions for Test Bank' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await page.getByLabel('Bank name').fill('Updated Bank');
  await page.getByRole('link', { name: 'Issued checks' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByLabel('Bank name')).toHaveValue('Updated Bank');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('row', { name: /Updated Bank/ })).toBeVisible();

  for (const direction of ['received', 'issued'] as const) {
    const number = direction === 'received' ? '000271' : '000272';
    await page.getByRole('link', { name: `${direction} checks` }).click();
    await page.getByRole('link', { name: `Record ${direction} check` }).click();
    await page.getByLabel('Sayad ID').fill(number);
    await page.getByLabel('Purpose').fill('Invoice');
    const [party, otherParty] =
      direction === 'received' ? ['Drawer', 'Payee'] : ['Payee', 'Drawer'];
    await page.getByLabel(party).fill('شرکت نمونه');
    await expect(page.getByLabel(otherParty)).toHaveCount(0);
    await page.getByLabel('Amount in rials').fill('۱۲۳۴۵۰۰۰');
    await page.getByLabel('Due date').fill('2026-12-30');
    await page.getByLabel('Status').selectOption({ label: 'Pending' });
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('row', { name: new RegExp(number) })).toBeVisible();
    await page.getByRole('button', { name: `Actions for ${number}` }).click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    await page.getByLabel('Status').selectOption({ label: 'Cleared' });
    await page.getByRole('button', { name: 'Save changes' }).click();
    await page.getByRole('combobox', { name: 'Status' }).selectOption({ label: 'Cleared' });
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.getByRole('row', { name: new RegExp(`${number}.*Cleared`) })).toBeVisible();
  }
  await expect(page.getByRole('row', { name: /000271/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Bank accounts' }).click();
  await page.getByRole('button', { name: 'Actions for Updated Bank' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('row', { name: /Updated Bank/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Received checks' }).click();
  await page.getByRole('searchbox').fill('۰۰۰۲۷۱');
  await expect(page.getByRole('row', { name: /000271/ })).toBeVisible();
  await page.getByRole('button', { name: 'Actions for 000271' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('row', { name: /000271/ })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('row', { name: /000271/ })).toHaveCount(0);
});

test('enters a Solar Hijri due date and retains the same date across calendars and time zones', async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByLabel('Calendar', { exact: true }).selectOption('persian');
  await page.getByLabel('Numbering system').selectOption('arabext');
  await page.getByRole('button', { name: 'فارسی' }).click();
  await page.getByRole('link', { name: 'مدیریت چک' }).click();
  await expect(page.getByRole('heading', { name: 'مدیریت چک' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'ثبت چک صادره' })).toBeVisible();
  await page.getByRole('link', { name: 'چک‌های دریافتی', exact: true }).click();
  await page.getByRole('link', { name: 'ثبت چک دریافتی' }).click();
  await page.getByLabel('شناسه صیادی').fill('001405');
  await page.getByLabel('بابت').fill('پرداخت فاکتور');
  await page.getByLabel('صادرکننده').fill('شرکت نمونه');
  await page.getByLabel('وضعیت', { exact: false }).selectOption({ label: 'Pending' });
  await page.getByLabel('مبلغ به ریال').fill('۱۲۳۴۰۰۰');
  const due = page.getByLabel('تاریخ سررسید');
  await due.fill('۱۴۰۴/۱۲/۳۰');
  await page.getByRole('button', { name: 'ذخیره تغییرات' }).click();
  await expect(due).toHaveAttribute('aria-invalid', 'true');
  await due.fill('۱۴۰۵/۰۱/۰۱');
  await page.getByRole('button', { name: 'ذخیره تغییرات' }).click();

  const row = page.getByRole('row', { name: /001405/ });
  const date = row.locator('time');
  await expect(date).toHaveText('۱ فروردین ۱۴۰۵');
  await expect(date).toHaveAttribute('datetime', '2026-03-21');
  await pickDate(page, 'سررسید از تاریخ', 1405, 1, '2026-03-21');
  await pickDate(page, 'سررسید تا تاریخ', 1405, 1, '2026-03-21');
  await page.getByRole('button', { name: 'اعمال فیلترها' }).click();
  await expect(date).toBeVisible();
  await expect(page.getByRole('row', { name: /008412|007344/ })).toHaveCount(0);
  await row.getByRole('button').click();
  await page.getByRole('menuitem', { name: 'ویرایش' }).click();
  await expect(due).toHaveValue('۱۴۰۵/۰۱/۰۱');

  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByLabel('Calendar', { exact: true }).selectOption('gregory');
  await page.getByLabel('Numbering system').selectOption('latn');
  await page.getByLabel('Time zone', { exact: true }).selectOption('America/New_York');
  await expect(page.locator('time[datetime="2026-11-16T08:30:00Z"]')).toContainText('3:30');
  await page.getByRole('link', { name: 'Received checks' }).click();
  await expect(date).toHaveText('Mar 21, 2026');
  await expect(date).toHaveAttribute('datetime', '2026-03-21');
});

test('switches amount units and preserves edited check amounts across reloads', async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  const currency = page.getByLabel('Currency', { exact: true });
  await expect(currency).toHaveValue('rial');
  await currency.selectOption('toman');
  await expect(page.getByText('1,234.5 Toman', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Issued checks' }).click();
  await expect(page.getByText('1,200,000 Toman', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Received checks' }).click();
  const check = page.getByRole('row', { name: /008412/ });
  await expect(check).toContainText('2,400,000 Toman');
  await check.getByRole('button').click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const amount = page.getByLabel('Amount in tomans');
  await expect(amount).toHaveValue('2400000');
  await amount.fill('۱۲۳٫۵۱۷');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await amount.fill('۱۲۳٫۵');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(check).toContainText('123.5 Toman');
  await page.reload();
  await expect(check).toContainText('123.5 Toman');
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(currency).toHaveValue('toman');
  await currency.selectOption('rial');
  await page.getByRole('link', { name: 'Received checks' }).click();
  await expect(check).toContainText('1,235 Rial');
});

for (const width of [390, 1440]) {
  test(`finance is accessible in Persian and English at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signIn(page);
    for (const language of ['en', 'fa'] as const) {
      if (language === 'fa') {
        await page.getByRole('button', { name: 'فارسی' }).click();
        await expect(page.getByRole('heading', { name: 'حساب‌های بانکی' })).toBeVisible();
      }
      await expect(page.locator('html')).toHaveAttribute('dir', language === 'fa' ? 'rtl' : 'ltr');
      for (const path of [
        'bank-accounts',
        'bank-accounts/types',
        'bank-accounts/new',
        'checks',
        'checks/issued',
        'checks/received/new',
      ]) {
        await page.goto(`/finance/${path}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
        if (path === 'checks/issued') {
          const label = language === 'fa' ? 'سررسید از تاریخ' : 'Due date from';
          const trigger = page.getByLabel(label, { exact: true });
          await trigger.click();
          await expect(page.getByRole('dialog', { name: label })).toBeVisible();
          expect(
            (await new AxeBuilder({ page }).include('.date-picker').analyze()).violations,
          ).toEqual([]);
          await page.keyboard.press('Escape');
          await expect(trigger).toBeFocused();
        }
      }
      await page.goto('/finance/bank-accounts');
    }
  });
}
