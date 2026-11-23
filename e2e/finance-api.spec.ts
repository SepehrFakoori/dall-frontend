import { expect, test } from '@playwright/test';
import { djangoPage } from './django-page';

test('bank CRUD uses the documented API and restores the JWT session on reload', async ({
  page,
}) => {
  const input = {
    bank_name: 'Example Bank',
    branch_name: 'Central',
    account_number: '00052',
    iban: '120000000000000000000052',
    tenant: 2,
    account_type: 4,
  };
  let account = { id: 1, ...input };
  const types = [{ id: 3, name: 'Other account type', tenant: 7 }];
  let exists = false;
  let refreshes = 0;
  let refreshToken = 'refresh-token';
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.slice('/api'.length);
    const method = request.method();
    const json = (body: unknown, status = 200) => route.fulfill({ json: body, status });
    if (path === '/login/') {
      expect(request.postDataJSON()).toEqual({ username: 'operator', password: 'example' });
      return json({ access: 'initial-token', refresh: refreshToken });
    }
    if (path === '/refresh/') {
      expect(request.postDataJSON()).toEqual({ refresh: refreshToken });
      refreshToken = `refresh-token-${++refreshes}`;
      return json({ access: 'refreshed-token', refresh: refreshToken });
    }
    if (path === '/logout/') {
      expect(request.postDataJSON()).toEqual({ refresh: refreshToken });
      return route.fulfill({ status: 200 });
    }
    if (
      path.startsWith('/finance/') &&
      request.headers().authorization === 'Bearer initial-token'
    ) {
      return json({}, 401);
    }
    if (path === '/users/me/') {
      expect(request.headers().authorization).toMatch(/^Bearer (initial|refreshed)-token$/);
      return json({ id: 42, username: 'operator', first_name: '', last_name: '' });
    }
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
    expect(request.headers().authorization).toBe('Bearer refreshed-token');
    if (path === '/finance/accounts-types/') {
      if (method === 'GET') return json(djangoPage(types, url, 1));
      expect(method).toBe('POST');
      expect(request.postDataJSON()).toEqual({ name: 'Current account', tenant: 2 });
      const type = { id: 4, name: 'Current account', tenant: 2 };
      types.push(type);
      return json(type, 201);
    }
    if (path === '/finance/accounts-types/4/') {
      const index = types.findIndex(({ id }) => id === 4);
      if (method === 'GET') return json(types[index]);
      if (method === 'PATCH') {
        expect(request.postDataJSON()).toEqual({ name: 'Checking', tenant: 2 });
        types[index].name = 'Checking';
        return json(types[index]);
      }
      expect(method).toBe('DELETE');
      types.splice(index, 1);
      return route.fulfill({ status: 204 });
    }
    if (path === '/finance/bank-accounts/') {
      if (method === 'GET') return json(djangoPage(exists ? [account] : [], url, 1));
      expect(method).toBe('POST');
      expect(request.postDataJSON()).toEqual(input);
      exists = true;
      return json(account, 201);
    }
    expect(path).toBe('/finance/bank-accounts/1/');
    if (method === 'GET') return json(account);
    if (method === 'PATCH') {
      const values = request.postDataJSON();
      if (values.account_number === 'reserved') return json({ account_number: ['Invalid'] }, 400);
      account = { ...account, ...values };
      return json(account);
    }
    expect(method).toBe('DELETE');
    exists = false;
    return route.fulfill({ status: 204 });
  });

  await page.goto('http://127.0.0.1:5175/login');
  await page.getByLabel('Username', { exact: true }).fill('operator');
  await page.getByLabel('Password', { exact: true }).fill('example');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('link', { name: 'Bank accounts', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No records yet' })).toBeVisible();
  expect(refreshes).toBe(1);
  const banksUrl = page.url();
  await page.reload();
  await expect(page).toHaveURL(banksUrl);
  await expect(page.getByRole('heading', { name: 'No records yet' })).toBeVisible();
  expect(refreshes).toBe(2);
  await page.getByRole('link', { name: 'Add bank account' }).click();
  await page.getByLabel('Tenant').selectOption('2');
  await page.getByRole('link', { name: 'Add account type' }).click();
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Current account');
  await expect(page.getByLabel('Tenant')).toHaveValue('2');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByLabel('Account type')).toHaveValue('4');
  await expect(page.getByRole('option', { name: 'Other account type' })).toHaveCount(0);
  await page.getByLabel('Bank name').fill('Example Bank');
  await page.getByLabel('Branch name').fill('Central');
  await page.getByLabel('Account number').fill('00052');
  await page.getByLabel('IBAN').fill('120000000000000000000052');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('button', { name: 'Actions for Example Bank' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await page.getByLabel('Account number').fill('reserved');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByLabel('Account number')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Account number')).toHaveValue('reserved');
  await page.getByLabel('Account number').fill('00053');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('row', { name: /Example Bank.*00053/ })).toBeVisible();
  await page.getByRole('button', { name: 'Actions for Example Bank' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { name: 'No records yet' })).toBeVisible();
  await page.getByRole('link', { name: 'Account types' }).click();
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.getByRole('button', { name: 'Actions for Current account' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Checking');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.getByRole('button', { name: 'Actions for Checking' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('row', { name: /Checking/ })).toHaveCount(0);
  await expect(page.getByRole('row', { name: /Other account type/ })).toBeVisible();
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('http://127.0.0.1:5175/login');
  await page.goto(banksUrl);
  await expect(page).toHaveURL('http://127.0.0.1:5175/login');
  expect(refreshes).toBe(2);
});
