import { expect, test } from '@playwright/test';

test('bank CRUD uses the documented API and refreshes an expired access token', async ({
  page,
}) => {
  let account = { id: 1, name: 'Example Bank', account_number: '00052', organization: 2 };
  let exists = false;
  let refreshes = 0;
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice('/api'.length);
    const method = request.method();
    const json = (body: unknown, status = 200) => route.fulfill({ json: body, status });
    if (path === '/login/') {
      expect(request.postDataJSON()).toEqual({ username: 'operator', password: 'example' });
      return json({ access: 'initial-token', refresh: 'refresh-token' });
    }
    if (path === '/refresh/') {
      refreshes++;
      expect(request.postDataJSON()).toEqual({ refresh: 'refresh-token' });
      return json({ access: 'refreshed-token' });
    }
    if (path === '/logout/') {
      expect(request.postDataJSON()).toEqual({ refresh: 'refresh-token' });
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
    if (path === '/organizations/') return json([{ id: 2, name: 'Example Co' }]);
    expect(request.headers().authorization).toBe('Bearer refreshed-token');
    if (path === '/finance/bank-accounts/') {
      if (method === 'GET') return json(exists ? [account] : []);
      expect(method).toBe('POST');
      expect(request.postDataJSON()).toEqual({
        name: account.name,
        account_number: account.account_number,
        organization: account.organization,
      });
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
  await page.getByRole('link', { name: 'Add bank account' }).click();
  await page.getByLabel('Bank name').fill('Example Bank');
  await page.getByLabel('Account number').fill('00052');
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
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('http://127.0.0.1:5175/login');
});
