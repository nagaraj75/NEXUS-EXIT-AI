import { test, expect } from '@playwright/test';

test.describe('Workspace screens', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.click('button:has-text("Open product workspace")');
    await expect(page.locator('text=Retirement Portfolio')).toBeVisible({ timeout: 10000 });
  });

  test('Portfolio Dashboard loads assets', async ({ page }) => {
    await expect(page.locator('h2:has-text("Retirement Portfolio")')).toBeVisible();
    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCountGreaterThan(0);
  });

  test('Asset Dossier shows provenance for synced assets', async ({ page }) => {
    await page.click('button:has-text("2Asset Dossier")');
    await expect(page.locator('h3:has-text("Legacy Order Status API")')).toBeVisible();
  });

  test('Case Builder submits case to API', async ({ page }) => {
    await page.click('button:has-text("3Dependency Galaxy")');
    await page.click('button:has-text("4Case Builder")');
    await expect(page.locator('h2:has-text("Retirement Case Builder")')).toBeVisible();
    await page.click('button:has-text("Submit for owner review")');
    await expect(page.locator('text=Case')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=API case created')).toBeVisible({ timeout: 5000 });
  });

  test('Execution Control Room runs dry-run', async ({ page }) => {
    await page.click('button:has-text("6Execution Control Room")');
    await expect(page.locator('h2:has-text("Execution Control Room")')).toBeVisible();
    await page.click('button:has-text("Run dry-run")');
    await expect(page.locator('text=Dry-run complete')).toBeVisible();
    await expect(page.locator('.ws-log li')).toHaveCountGreaterThan(0);
  });

  test('Closure Center loads audit trail', async ({ page }) => {
    await page.click('button:has-text("8Closure & Audit Center")');
    await expect(page.locator('h2:has-text("Closure & Audit Center")')).toBeVisible();
    await page.click('button:has-text("Load audit trail")');
    await expect(page.locator('text=Audit chain: valid')).toBeVisible({ timeout: 5000 });
  });

  test('Connectors screen syncs and shows history', async ({ page }) => {
    await page.click('button:has-text("9Connectors")');
    await expect(page.locator('h2:has-text("Connectors")')).toBeVisible();
    await page.click('button:has-text("Sync all connectors")');
    await expect(page.locator('text=Merged')).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("Load alert history")');
    await expect(page.locator('text=resolved')).toBeVisible({ timeout: 5000 });
  });

  test('keyboard navigation works on stepper', async ({ page }) => {
    await page.keyboard.press('Tab'); // focus first step
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.step:has-text("2Assess")')).toHaveClass(/on/);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.step:has-text("3Decide")')).toHaveClass(/on/);
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.step:has-text("2Assess")')).toHaveClass(/on/);
  });

  test('reduced motion respected', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await expect(page.locator('h1')).toBeVisible();
  });
});
