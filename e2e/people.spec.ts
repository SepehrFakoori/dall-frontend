import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { signIn, signInFromForm } from './sign-in';

const password = 'Test-Account-2026';
const workspace = (page: Page) => page.getByRole('navigation', { name: 'Workspace', exact: true });

async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/login');
}

async function createUser(page: Page, username: string, department: string, team: string) {
  await workspace(page).getByRole('link', { name: 'People' }).click();
  await page.getByRole('link', { name: 'Create user' }).click();
  await page.getByLabel(/^Username/).fill(username);
  await page.getByLabel(/^Password/).fill(password);
  await page.getByLabel(/^Confirm password/).fill(password);
  await page.getByLabel('Department', { exact: true }).selectOption({ label: department });
  await page.getByLabel('Team', { exact: true }).selectOption({ label: team });
  await page.getByRole('button', { name: 'Create user', exact: true }).click();
  await expect(page.getByRole('row', { name: new RegExp(username) })).toContainText(team);
}

async function editPermissions(page: Page, username: string) {
  await workspace(page).getByRole('link', { name: 'Permissions' }).click();
  await page
    .getByRole('row', { name: new RegExp(username) })
    .getByRole('link', { name: 'Manage permissions' })
    .click();
  await expect(page.getByRole('heading', { name: `Permissions for ${username}` })).toBeVisible();
}

test('admin grants HR access, HR onboards staff, and finance delegates within its own department', async ({
  page,
}) => {
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Organization dashboard' })).toBeVisible();
  await createUser(page, 'new-hr', 'Human Resources', 'People Operations');
  await editPermissions(page, 'new-hr');
  const organization = page.getByRole('group', { name: 'Organization', exact: true });
  await organization.getByRole('checkbox', { name: 'View organization members' }).check();
  await organization.getByRole('checkbox', { name: 'Create user accounts' }).check();
  await organization.getByRole('checkbox', { name: 'Assign departments and teams' }).check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL('/permissions');
  await signOut(page);
  await signInFromForm(page, 'new-hr', password);
  await expect(page.getByRole('heading', { name: 'HR dashboard' })).toBeVisible();
  await expect(workspace(page).getByRole('link', { name: 'Permissions' })).toHaveCount(0);
  await createUser(page, 'new-finance', 'Finance', 'Treasury');
  await page
    .getByRole('row', { name: /new-finance/ })
    .getByRole('link', { name: 'Assign department or team' })
    .click();
  await page.getByLabel('Team', { exact: true }).selectOption({ label: 'Accounting' });
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('row', { name: /new-finance/ })).toContainText('Accounting');
  await signOut(page);
  await signInFromForm(page, 'finance-demo', 'Dall-Demo-2026');
  await expect(page.getByRole('heading', { name: 'Department dashboard' })).toBeVisible();
  await workspace(page).getByRole('link', { name: 'Permissions' }).click();
  await expect(page.getByRole('row', { name: /new-hr/ })).toHaveCount(0);
  await editPermissions(page, 'new-finance');
  await expect(page.getByRole('checkbox', { name: 'Create user accounts' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Delegate department permissions' })).toHaveCount(
    0,
  );
  await page.getByRole('checkbox', { name: 'View bank accounts' }).check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL('/permissions');
  await signOut(page);
  await signInFromForm(page, 'new-finance', password);
  await expect(page.getByRole('heading', { name: 'My workspace' })).toBeVisible();
  await page.getByRole('link', { name: 'Bank accounts', exact: true }).click();
  await expect(page.getByRole('table', { name: 'Bank accounts' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Add bank account' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Issued checks' })).toHaveCount(0);
});

test('blocks direct URLs and keeps the administration UI usable in Persian', async ({ page }) => {
  await signIn(page, 'hr-demo');
  await page.goto('/permissions/4');
  await expect(page.getByRole('alert')).toHaveText('You do not have permission to view this page.');
  await page.goto('/finance/bank-accounts');
  await expect(page.getByRole('alert')).toHaveText('You do not have permission to view this page.');
  await signOut(page);
  await signIn(page, 'member-demo');
  await page.goto('/finance/bank-accounts/new');
  await expect(page.getByRole('alert')).toHaveText('You do not have permission to view this page.');
  await page.goto('/people');
  await expect(page.getByRole('alert')).toHaveText('You do not have permission to view this page.');
  await signOut(page);
  await signIn(page);
  await page.getByRole('button', { name: 'فارسی' }).click();
  await page.goto('/permissions/2');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: /دسترسی‌های hr-demo/ })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
