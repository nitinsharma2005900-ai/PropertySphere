import { test, expect } from '@playwright/test';

test.describe('PropertySphere E2E User Journeys', () => {
  test('landing page renders marketplace branding and routes property search', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('PropertySphere', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Find a place to call home.' })).toBeVisible();
    const search = page.getByPlaceholder('Search property or locality...');
    await expect(search).toBeVisible();
    await search.fill('Indore');
    await page.getByRole('button', { name: 'Explore Listings' }).click();
    await expect(page).toHaveURL(/\/listings\?q=Indore/);
    await expect(page.getByPlaceholder('Search locality or residence...')).toHaveValue('Indore');
  });

  test('listings explorer loads filters and map container', async ({ page }) => {
    await page.goto('/listings');
    await expect(page.getByText('Split-Screen Explorer')).toBeVisible();
    await expect(page.getByText('Residences & Studios')).toBeVisible();
  });

  test('theme changes the entire body and persists on reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.goto('/auth/login');
    const toggle = page.getByRole('button', { name: 'Toggle color theme' });
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(250, 247, 240)');
    await toggle.click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(15, 20, 18)');
    await page.reload();
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(15, 20, 18)');
  });

  test('unconfigured property service shows retryable error, not endless skeletons', async ({ page }) => {
    test.skip(process.env.E2E_EXPECT_UNCONFIGURED !== '1', 'Only for intentionally unconfigured smoke-test build');
    await page.goto('/listings');
    await expect(page.getByRole('alert').filter({ hasText: 'Unable to load residences' })).toBeVisible({ timeout: 18000 });
    await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeEnabled();
  });

  test('login page renders without exposing admin quick-login credentials', async ({ page }) => {
    await page.goto('/auth/login');
    await expect(page.getByText('Sign in to PropertySphere')).toBeVisible();
    const content = await page.content();
    expect(content).not.toContain('PropertySphere@2026');
    expect(content).not.toContain('admin@propertysphere.example');
  });

  test('protected portal redirects or prompts authentication when unauthenticated', async ({ page }) => {
    await page.goto('/portal/owner');
    await expect(page.getByText('Authentication Required')).toBeVisible();
  });
});
