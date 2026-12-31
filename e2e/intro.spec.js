import { test, expect } from '@playwright/test';

test.describe('Introduction page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('loads and shows hero with tagline', async ({ page }) => {
    await expect(page.locator('h1')).toContainText(
      'Plan safely. Transition completely. Prove closure.'
    );
    await expect(page.locator('text=Autonomous Software Product Retirement')).toBeVisible();
  });

  test('shows safety boundary statement', async ({ page }) => {
    await expect(
      page.locator('text=Autonomous where it is safe, human where it matters')
    ).toBeVisible();
  });

  test('shows problem table with 5 rows', async ({ page }) => {
    const rows = page.locator('#problem table tbody tr');
    await expect(rows).toHaveCount(5);
  });

  test('Traditional vs Agentic comparison toggles', async ({ page }) => {
    await expect(page.locator('button:has-text("Traditional approach")')).toBeVisible();
    await expect(page.locator('button:has-text("NEXUS EXIT · Agentic")')).toBeVisible();
    // Default is Agentic
    await expect(
      page.locator('button[aria-pressed="true"]:has-text("NEXUS EXIT · Agentic")')
    ).toBeVisible();
    // Click Traditional
    await page.click('button:has-text("Traditional approach")');
    await expect(
      page.locator('button[aria-pressed="true"]:has-text("Traditional approach")')
    ).toBeVisible();
    // Content should change
    await expect(page.locator('text=Spreadsheet CMDB, stale inventories')).toBeVisible();
  });

  test('Workflow stepper navigates', async ({ page }) => {
    const steps = page.locator('.step');
    await expect(steps.first()).toHaveClass(/on/); // Discover is active by default
    await page.click('button:has-text("2Assess")');
    await expect(page.locator('.step:has-text("2Assess")')).toHaveClass(/on/);
    await expect(page.locator('text=Stage 2 — Assess')).toBeVisible();
  });

  test('Agent pipeline shows 11 agents', async ({ page }) => {
    const agents = page.locator('.agent-btn');
    await expect(agents).toHaveCount(11);
    // Challenge and Independent Verification should be marked as independent blockers
    await expect(page.locator('.agent-btn.guard')).toHaveCount(2);
  });

  test('ROS/RRS sliders update bands', async ({ page }) => {
    const rosSlider = page.locator('#ros');
    const rrsSlider = page.locator('#rrs');
    // Check initial values
    await expect(page.locator('text=Review shortlist')).toBeVisible(); // ROS 72
    // Drag ROS down
    await rosSlider.fill('40');
    await expect(page.locator('text=Defer')).toBeVisible();
    // Drag RRS up
    await rrsSlider.fill('75');
    await expect(page.locator('text=Enhanced review')).toBeVisible();
  });

  test('opens workspace from hero', async ({ page }) => {
    await page.click('button:has-text("Open product workspace")');
    await expect(page.locator('text=Retirement Portfolio')).toBeVisible({ timeout: 5000 });
  });

  test('opens workspace from nav', async ({ page }) => {
    await page.click('button:has-text("Open workspace")');
    await expect(page.locator('text=Retirement Portfolio')).toBeVisible({ timeout: 5000 });
  });
});
