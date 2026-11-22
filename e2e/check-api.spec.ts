import { expect, test } from '@playwright/test';
import type { Check, CheckOption } from '../src/features/finance/model';
import { signInFromForm } from './sign-in';

test('connected checks load direction from the catalogs and send the documented payloads', async ({
  page,
}) => {
  const types: CheckOption[] = [{ id: 82, name: 'Supplier', type: 'issued' }];
  const statuses: CheckOption[] = [
    { id: 92, name: 'Paid', type: 'issued' },
    { id: 93, name: 'Deposited', type: 'received' },
  ];
  const issued: Check = {
    id: 12,
    sayad_id: 'out-012',
    purpose: 'Supplies',
    description: 'Existing wholesale invoice',
    due_date: '2026-12-01',
    amount: '998.01',
    drawer: null,
    payee: 'Supplier Co',
    type: 82,
    status: 92,
  };
  const created: Check = {
    id: 13,
    sayad_id: '001309',
    purpose: 'Invoice 309',
    description: 'Customer payment',
    due_date: '2026-12-31',
    amount: '1234.56',
    drawer: 'Customer Co',
    payee: null,
    type: 81,
    status: 91,
  };
  const checks: Check[] = [issued];
  const requests = new Set<string>();

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice('/api'.length);
    const method = request.method();
    const json = (body: unknown, status = 200) => route.fulfill({ json: body, status });
    requests.add(`${method} ${path}`);
    if (path === '/login/') return json({ access: 'finance-token', refresh: 'finance-refresh' });
    expect(request.headers().authorization).toBe('Bearer finance-token');
    if (path === '/users/me/')
      return json({ id: 76, username: 'operator', first_name: '', last_name: '' });
    if (path === '/finance/checks-types/') {
      if (method === 'GET') return json(types);
      expect(method).toBe('POST');
      expect(request.postDataJSON()).toEqual({ name: 'Collections', type: 'received' });
      const option: CheckOption = { id: 81, name: 'Collections', type: 'received' };
      types.push(option);
      return json(option, 201);
    }
    if (path === '/finance/checks-status/') {
      if (method === 'GET') return json(statuses);
      expect(method).toBe('POST');
      expect(request.postDataJSON()).toEqual({ name: 'Awaiting deposit', type: 'received' });
      const option: CheckOption = { id: 91, name: 'Awaiting deposit', type: 'received' };
      statuses.push(option);
      return json(option, 201);
    }
    if (path === '/finance/checks-status/91/') {
      expect(method).toBe('PATCH');
      expect(request.postDataJSON()).toEqual({ name: 'Awaiting collection', type: 'received' });
      const option = statuses.find(({ id }) => id === 91)!;
      option.name = 'Awaiting collection';
      return json(option);
    }
    if (path === '/finance/checks/') {
      if (method === 'GET') return json(checks);
      expect(method).toBe('POST');
      const { id, ...payload } = created;
      expect(id).toBe(13);
      expect(request.postDataJSON()).toEqual(payload);
      checks.push(created);
      return json(created, 201);
    }
    if (path === '/finance/checks/12/') {
      expect(method).toBe('GET');
      return json(issued);
    }
    expect(path).toBe('/finance/checks/13/');
    if (method === 'GET') return json(created);
    if (method === 'PATCH') {
      expect(request.postDataJSON()).toMatchObject({ status: 93, type: 81, amount: '1234.56' });
      created.status = 93;
      return json(created);
    }
    expect(method).toBe('DELETE');
    checks.splice(checks.indexOf(created), 1);
    return route.fulfill({ status: 204 });
  });

  await page.goto('http://127.0.0.1:5175/login');
  await signInFromForm(page, 'operator', 'test-credential');
  await page.getByRole('link', { name: 'Received checks', exact: true }).click();
  await expect(page.getByText('Add at least one check type', { exact: false })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Finance' })
    .getByRole('link', { name: 'Check setup' })
    .click();
  await page.getByRole('link', { name: 'Add check type' }).click();
  await page.getByLabel('Name').fill('Collections');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('link', { name: 'Add check status' }).click();
  await page.getByLabel('Name').fill('Awaiting deposit');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('button', { name: 'Actions for Awaiting deposit' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await page.getByLabel('Name').fill('Awaiting collection');
  await page.getByRole('button', { name: 'Save changes' }).click();

  await page.getByRole('link', { name: 'Issued checks', exact: true }).click();
  await page.getByRole('link', { name: 'out-012' }).click();
  await expect(page.getByRole('heading', { name: 'Check details' })).toBeVisible();
  await expect(page.getByText('Existing wholesale invoice')).toBeVisible();
  await page.getByRole('link', { name: 'Received checks', exact: true }).click();
  await expect(page.getByRole('row', { name: /out-012/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Record received check' }).click();
  await page.getByLabel('Sayad ID').fill('۰۰۱۳۰۹');
  await page.getByLabel('Purpose').fill('Invoice 309');
  await page.getByLabel('Amount in rials').fill('۱۲۳۴٫۵۶');
  await page.getByLabel('Due date').fill('2026-12-31');
  await page.getByLabel('Drawer').fill('Customer Co');
  await page.getByLabel('Status').selectOption({ label: 'Awaiting collection' });
  await expect(page.getByRole('option', { name: 'Paid' })).toHaveCount(0);
  await page.getByLabel('Description').fill('Customer payment');
  await page.getByRole('button', { name: 'Save changes' }).click();
  const row = page.getByRole('row', { name: /001309/ });
  await expect(row).toContainText('1,234.56 Rial');
  await expect(row).toContainText('Awaiting collection');
  await row.getByRole('button').click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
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
