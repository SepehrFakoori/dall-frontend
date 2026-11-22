import { expect, type Page } from '@playwright/test';

export async function signIn(page: Page, username = 'demo') {
  await page.goto('/login');
  await signInFromForm(page, username, 'Dall-Demo-2026');
}

export async function signInFromForm(page: Page, username: string, password: string) {
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(new URL('/', page.url()).href);
}
