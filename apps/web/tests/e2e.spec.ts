import { test, expect } from '@playwright/test';

test.describe('PropertySphere E2E User Journeys', () => {
  test('landing page renders luxury branding and interactive search', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('PropertySphere')).toBeVisible();
    await expect(page.getByText('Architectural Living,')).toBeVisible();
    await expect(page.getByPlaceholder('Search Mumbai, Bengaluru, Pune, Hyderabad...')).toBeVisible();
  });

  test('listings explorer loads filters and map container', async ({ page }) => {
    await page.goto('/listings');
    await expect(page.getByText('Split-Screen Explorer')).toBeVisible();
    await expect(page.getByText('Residences & Studios')).toBeVisible();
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
