import { expect, test } from '@playwright/test';
import { djangoPage } from './django-page';
import { signInFromForm } from './sign-in';

test('adds an existing user and creates a new member in the selected organization', async ({
  page,
}) => {
  const users = [
    { id: 1, username: 'operator', first_name: '', last_name: '' },
    { id: 2, username: 'existing-user', first_name: 'Existing', last_name: 'User' },
  ];
  const memberships = [{ id: 10, tenant: 42, user: 1 }];

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const json = (body: unknown, status = 200) => route.fulfill({ json: body, status });
    if (path === '/api/login/') return json({ access: 'org-access', refresh: 'org-refresh' });
    expect(request.headers().authorization).toBe('Bearer org-access');

    if (path === '/api/users/me/') return json(users[0]);
    if (path === '/api/users/') return json(djangoPage(users, url, 1));
    if (path === '/api/tenant/')
      return json(
        djangoPage(
          [
            { id: 12, name: 'Other Organization' },
            { id: 42, name: 'Selected Organization' },
          ],
          url,
          1,
        ),
      );
    if (path === '/api/tenant/42/memberships/') {
      if (request.method() === 'GET') return json(djangoPage(memberships, url, 2));
      expect(request.method()).toBe('POST');
      expect(request.postDataJSON()).toEqual({ tenant: 42, user: 2 });
      const membership = { id: 11, tenant: 42, user: 2 };
      memberships.push(membership);
      return json(membership, 201);
    }
    expect(path).toBe('/api/tenant/42/memberships/create-user/');
    expect(request.method()).toBe('POST');
    expect(request.postDataJSON()).toEqual({
      username: 'new-user',
      password: 'Example-Test-Password',
      first_name: 'New',
      last_name: 'Member',
    });
    const user = { id: 3, username: 'new-user', first_name: 'New', last_name: 'Member' };
    const membership = { id: 12, tenant: 42, user: user.id };
    users.push(user);
    memberships.push(membership);
    return json({ ...membership, user }, 201);
  });

  await page.goto('http://127.0.0.1:5175/login');
  await signInFromForm(page, 'operator', 'test-credential');
  await page.getByRole('link', { name: 'Organization members', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Add existing user' })).toHaveCount(0);
  await page.getByLabel('Organization', { exact: true }).selectOption('42');
  await expect(page.getByRole('row', { name: /operator/ })).toBeVisible();
  await page.getByRole('link', { name: 'Add existing user' }).click();
  await expect(page.getByRole('option', { name: 'operator' })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'User', exact: true }).selectOption('2');
  await page.getByRole('button', { name: 'Add existing user' }).click();
  await expect(page.getByRole('row', { name: /existing-user/ })).toBeVisible();

  await page.getByRole('link', { name: 'Create user', exact: true }).click();
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill('new-user');
  await page.getByLabel('First name').fill('New');
  await page.getByLabel('Last name').fill('Member');
  await page.getByLabel(/^Password/).fill('Example-Test-Password');
  await page.getByLabel('Confirm password').fill('mismatch');
  await page.getByRole('button', { name: 'Create user' }).click();
  await expect(page.getByText('The passwords must match.')).toBeVisible();
  await page.getByLabel('Confirm password').fill('Example-Test-Password');
  await page.getByRole('button', { name: 'Create user' }).click();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByRole('row', { name: /new-user/ })).toContainText('Member');
});
