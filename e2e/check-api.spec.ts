import { expect, test } from '@playwright/test';
import type { Check, CheckOption } from '../src/features/finance/model';
import { pickDate } from './date-picker';
import { djangoPage } from './django-page';
import { signInFromForm } from './sign-in';

test('connected checks filter by type, status and due date and send the documented CRUD payloads', async ({
  page,
}) => {
  const types: CheckOption[] = [
    { id: 82, name: 'Supplier', type: 'issued', tenant: 2 },
    { id: 83, name: 'Reimbursement', type: 'issued', tenant: 2 },
  ];
  const statuses: CheckOption[] = [
    { id: 92, name: 'Paid', type: 'issued', tenant: 2 },
    { id: 93, name: 'Deposited', type: 'received', tenant: 2 },
    { id: 94, name: 'Outstanding', type: 'issued', tenant: 2 },
    { id: 95, name: 'Other tenant status', type: 'received', tenant: 7 },
  ];
  const issued: Check = {
    id: 12,
    sayad_id: 'out-012',
    purpose: 'Supplies',
    description: 'Existing wholesale invoice',
    due_date: '2026-12-01',
    amount: '998',
    drawer: 'Legacy drawer',
    payee: 'Supplier Co',
    type: 82,
    status: 92,
  };
  const created: Check = {
    id: 13,
    sayad_id: '001309',
    purpose: 'Invoice 309',
    description: 'Customer payment with "amount":1234 in the note',
    due_date: '2026-12-31',
    amount: '900719925474099993',
    drawer: 'Customer Co',
    payee: null,
    type: 81,
    status: 91,
  };
  const outstanding = { ...issued, id: 14, sayad_id: 'out-014', status: 94 };
  const reimbursement = { ...issued, id: 15, sayad_id: 'out-015', type: 83 };
  const before = { ...issued, id: 16, sayad_id: 'out-016', due_date: '2026-11-30' };
  const after = { ...issued, id: 17, sayad_id: 'out-017', due_date: '2026-12-02' };
  const checks: Check[] = [issued, outstanding, reimbursement, before, after];
  const requests = new Set<string>();

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const { searchParams } = url;
    const path = url.pathname.slice('/api'.length);
    const method = request.method();
    const json = (body: unknown, status = 200) => route.fulfill({ json: body, status });
    const checkJson = (body: Check | ReturnType<typeof djangoPage<Check>>, status = 200) =>
      route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify(body).replaceAll(/"amount":"(\d+)"/g, '"amount":$1'),
        status,
      });
    requests.add(`${method} ${path}`);
    if (path === '/login/') return json({ access: 'finance-token', refresh: 'finance-refresh' });
    expect(request.headers().authorization).toBe('Bearer finance-token');
    if (path === '/users/me/')
      return json({ id: 76, username: 'operator', first_name: '', last_name: '' });
    if (path === '/tenant/')
      return json(
        djangoPage(
          [
            { id: 2, name: 'Example Co' },
            { id: 7, name: 'Other Co' },
          ],
          url,
          1,
        ),
      );
    if (path === '/finance/checks-types/') {
      if (method === 'GET') return json(djangoPage(types, url, 1));
      expect(method).toBe('POST');
      expect(request.postDataJSON()).toEqual({
        name: 'Collections',
        type: 'received',
        tenant: 2,
      });
      const option: CheckOption = {
        id: 81,
        name: 'Collections',
        type: 'received',
        tenant: 2,
      };
      types.push(option);
      return json(option, 201);
    }
    if (path === '/finance/checks-status/') {
      if (method === 'GET') return json(djangoPage(statuses, url, 2));
      expect(method).toBe('POST');
      expect(request.postDataJSON()).toEqual({
        name: 'Awaiting deposit',
        type: 'received',
        tenant: 2,
      });
      const option: CheckOption = {
        id: 91,
        name: 'Awaiting deposit',
        type: 'received',
        tenant: 2,
      };
      statuses.push(option);
      return json(option, 201);
    }
    if (path === '/finance/checks-status/91/') {
      const option = statuses.find(({ id }) => id === 91)!;
      if (method === 'GET') return json(option);
      expect(method).toBe('PATCH');
      expect(request.postDataJSON()).toEqual({
        name: 'Awaiting collection',
        type: 'received',
        tenant: 2,
      });
      option.name = 'Awaiting collection';
      return json(option);
    }
    if (path === '/finance/checks/') {
      if (method === 'GET') {
        const types = searchParams.get('type')?.split(',');
        const statuses = searchParams.get('status')?.split(',');
        const from = searchParams.get('date_from');
        const to = searchParams.get('date_to');
        return checkJson(
          djangoPage(
            checks.filter(
              ({ type, status, due_date }) =>
                (!types || types.includes(String(type))) &&
                (!statuses || statuses.includes(String(status))) &&
                (!from || due_date >= from) &&
                (!to || due_date <= to),
            ),
            url,
            2,
          ),
        );
      }
      expect(method).toBe('POST');
      const payload = {
        ...created,
        id: undefined,
        payee: undefined,
        amount: Number(created.amount),
      };
      expect(request.postDataJSON()).toEqual(payload);
      expect(request.postData()).toMatch(/"amount":900719925474099993(?=[,}])/);
      expect(request.postDataJSON()).not.toHaveProperty('payee');
      checks.push(created);
      return checkJson(created, 201);
    }
    if (path === '/finance/checks/12/') {
      expect(method).toBe('GET');
      return checkJson(issued);
    }
    expect(path).toBe('/finance/checks/13/');
    if (method === 'GET') return checkJson(created);
    if (method === 'PATCH') {
      expect(request.postDataJSON()).toMatchObject({ status: 93, type: 81 });
      expect(request.postData()).toMatch(/"amount":900719925474099993(?=[,}])/);
      expect(request.postDataJSON()).not.toHaveProperty('payee');
      created.status = 93;
      return checkJson(created);
    }
    expect(method).toBe('DELETE');
    checks.splice(checks.indexOf(created), 1);
    return route.fulfill({ status: 204 });
  });

  await page.goto('http://127.0.0.1:5175/login');
  await signInFromForm(page, 'operator', 'test-credential');
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByLabel('Calendar', { exact: true })).toHaveValue('persian');
  await page.getByLabel('Calendar', { exact: true }).selectOption('gregory');
  await page.getByRole('link', { name: 'Received checks', exact: true }).click();
  await expect(page.getByText('Add at least one check type', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: 'Record received check' }).click();
  await page.getByRole('link', { name: 'Add check type' }).click();
  await page.getByLabel('Name').fill('Collections');
  await page.getByLabel('Tenant').selectOption('2');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByLabel('Sayad ID')).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Finance' })
    .getByRole('link', { name: 'Check setup' })
    .click();
  await page.getByRole('link', { name: 'Add check status' }).click();
  await page.getByLabel('Name').fill('Awaiting deposit');
  await page.getByLabel('Tenant').selectOption('2');
  await page.getByRole('button', { name: 'Save changes' }).click();
  const statusCatalog = page.locator('section').filter({
    has: page.getByRole('heading', { name: 'Check statuses', exact: true }),
  });
  await statusCatalog.getByRole('searchbox').fill('Awaiting deposit');
  await page.getByRole('button', { name: 'Actions for Awaiting deposit' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await page.getByLabel('Name').fill('Awaiting collection');
  await page.getByRole('button', { name: 'Save changes' }).click();

  await page.getByRole('link', { name: 'Issued checks', exact: true }).click();
  const issuedRow = page.getByRole('row', { name: /out-012/ });
  await expect(issuedRow.locator('.tag')).toHaveText(['Supplier', 'Paid']);
  await expect(page.getByRole('columnheader', { name: 'Drawer' })).toHaveCount(0);
  await expect(issuedRow).toContainText('Supplier Co');
  await page.getByRole('searchbox').fill('Legacy drawer');
  await expect(issuedRow).toHaveCount(0);
  await page.getByRole('searchbox').clear();
  const secondPage = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === '/api/finance/checks/' && url.searchParams.get('page') === '2';
  });
  await page.getByRole('button', { name: 'Next page' }).click();
  expect(new URL((await secondPage).url()).searchParams.get('type')).toBe('82,83');
  await expect(page.getByRole('row', { name: /out-016/ })).toBeVisible();
  await expect(issuedRow).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Check type' }).selectOption({ label: 'Supplier' });
  await page.getByRole('combobox', { name: 'Status' }).selectOption({ label: 'Paid' });
  await pickDate(page, 'Due date from', 2026, 12, '2026-12-01');
  await pickDate(page, 'Due date to', 2026, 11, '2026-11-30');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByLabel('Due date to')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('row', { name: /out-016/ })).toBeVisible();
  await pickDate(page, 'Due date to', 2026, 12, '2026-12-01');
  const filteredRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === '/api/finance/checks/' && url.searchParams.has('date_from');
  });
  await page.getByRole('button', { name: 'Apply filters' }).click();
  expect(Object.fromEntries(new URL((await filteredRequest).url()).searchParams)).toEqual({
    type: '82',
    status: '92',
    date_from: '2026-12-01',
    date_to: '2026-12-01',
  });
  await expect(issuedRow).toBeVisible();
  await expect(page.getByRole('row', { name: /out-01[4-7]/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByLabel('Due date from')).toHaveText('Choose date');
  await expect(page.getByRole('row', { name: /out-014/ })).toBeVisible();
  await page.getByRole('link', { name: 'out-012' }).click();
  await expect(page.getByRole('heading', { name: 'Check details' })).toBeVisible();
  await expect(page.getByText('Legacy drawer')).toHaveCount(0);
  await expect(page.getByText('Existing wholesale invoice')).toBeVisible();
  await page.getByRole('link', { name: 'Received checks', exact: true }).click();
  await expect(page.getByRole('row', { name: /out-012/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Record received check' }).click();
  await page.getByLabel('Sayad ID').fill('۰۰۱۳۰۹');
  await page.getByLabel('Purpose').fill('Invoice 309');
  await page.getByLabel('Amount in rials').fill('۹۰۰۷۱۹۹۲۵۴۷۴۰۹۹۹۹۳');
  await page.getByLabel('Due date').fill('2026-12-31');
  await page.getByLabel('Drawer').fill('Customer Co');
  await expect(page.getByLabel('Payee')).toHaveCount(0);
  await page.getByLabel('Status').selectOption({ label: 'Awaiting collection' });
  await expect(page.getByRole('option', { name: 'Paid' })).toHaveCount(0);
  await expect(page.getByRole('option', { name: 'Other tenant status' })).toHaveCount(0);
  await page.getByLabel('Description').fill(created.description);
  await page.getByRole('button', { name: 'Save changes' }).click();
  const row = page.getByRole('row', { name: /001309/ });
  await expect(row).toContainText('900,719,925,474,099,993 Rial');
  await expect(row).toContainText('Awaiting collection');
  await row.getByRole('button').click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(page.getByLabel('Description')).toHaveValue(created.description);
  await page.getByLabel('Status').selectOption({ label: 'Deposited' });
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(row).toContainText('Deposited');
  await row.getByRole('button').click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(row).toHaveCount(0);
  expect([...requests]).toEqual(
    expect.arrayContaining([
      'POST /finance/checks-types/',
      'POST /finance/checks-status/',
      'PATCH /finance/checks-status/91/',
      'GET /finance/checks/12/',
      'POST /finance/checks/',
      'PATCH /finance/checks/13/',
      'DELETE /finance/checks/13/',
    ]),
  );
});
