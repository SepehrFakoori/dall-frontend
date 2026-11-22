import { expect, test } from '@playwright/test';
import { signInFromForm } from './sign-in';

test('connected people management uses server capabilities and a scoped creation request', async ({
  page,
}) => {
  const member = {
    id: 9,
    username: 'new-staff',
    role: 'member',
    department_id: 12,
    team_id: 15,
    can_assign: true,
    organization_access: { granted: [], editable: [] },
    department_access: { granted: [], editable: [] },
  };
  let created = false;
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === '/api/login/')
      return route.fulfill({ json: { access: 'hr-test-token', refresh: 'hr-test-refresh' } });
    expect(req.headers().authorization).toBe('Bearer hr-test-token');
    if (path === '/api/users/me/') {
      return route.fulfill({
        json: {
          id: 2,
          username: 'backend-hr',
          first_name: '',
          last_name: '',
          workspace_access: {
            version: 1,
            organization: { id: 42, name: 'Example Organization' },
            department: { id: 12, name: 'Office' },
            role: 'hr',
            manage_permissions: false,
            permissions: [
              'organization.member.read',
              'organization.user.create',
              'organization.unit.assign',
            ],
          },
        },
      });
    }
    expect(path).toBe('/api/organizations/42/people/');
    if (req.method() === 'GET')
      return route.fulfill({
        json: {
          members: created ? [member] : [],
          departments: [{ id: 12, name: 'Office', teams: [{ id: 15, name: 'Office team' }] }],
          assignable_departments: [12],
        },
      });
    expect(req.method()).toBe('POST');
    expect(req.postDataJSON()).toEqual({
      username: 'new-staff',
      password: 'Scoped-Test-Password',
      department_id: 12,
      team_id: 15,
    });
    created = true;
    return route.fulfill({ status: 201, json: member });
  });
  await page.goto('http://127.0.0.1:5175/login');
  await signInFromForm(page, 'backend-hr', 'test-credential');
  await expect(page.getByRole('heading', { name: 'HR dashboard' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Bank accounts' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Permissions' })).toHaveCount(0);
  await page.getByRole('link', { name: /^Create user/ }).click();
  await page.getByLabel(/^Username/).fill('new-staff');
  await page.getByLabel(/^Password/).fill('Scoped-Test-Password');
  await page.getByLabel(/^Confirm password/).fill('Scoped-Test-Password');
  await page.getByLabel('Department', { exact: true }).selectOption('12');
  await page.getByLabel('Team', { exact: true }).selectOption('15');
  await page.getByRole('button', { name: 'Create user', exact: true }).click();
  await expect(page.getByRole('row', { name: /new-staff/ })).toContainText('Office team');
});
