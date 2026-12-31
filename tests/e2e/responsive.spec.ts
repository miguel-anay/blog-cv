import { test, expect } from '@playwright/test';

const PAGES = ['/', '/blog', '/about', '/cv', '/courses'];

test.describe('responsive layout — no horizontal overflow', () => {
  for (const path of PAGES) {
    test(`${path}`, async ({ page }) => {
      await page.goto(path);
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  }
});

test.describe('home hero 3D assets', () => {
  test('the head preloads the models the scene needs first', async ({ page }) => {
    await page.goto('/');
    const preloaded = await page
      .locator('head link[rel="preload"]')
      .evaluateAll((links) => links.map((l) => l.getAttribute('href')));
    expect(preloaded).toEqual(
      expect.arrayContaining([
        '/models/_eval/avatar.glb',
        '/models/_eval/room.glb',
        '/models/_eval/room.webp',
      ]),
    );
  });

  test('the room starts downloading before the avatar finishes', async ({ page }) => {
    let avatarFinished = false;
    let roomStartedFirst = false;
    page.on('requestfinished', (r) => {
      if (r.url().endsWith('/avatar.glb')) avatarFinished = true;
    });
    page.on('request', (r) => {
      if (r.url().endsWith('/room.glb')) roomStartedFirst = !avatarFinished;
    });
    // Hold the avatar back so a sequential loader cannot start the room first.
    await page.route('**/avatar.glb', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    const roomRequest = page.waitForRequest('**/room.glb');
    await page.goto('/');
    await roomRequest;
    expect(roomStartedFirst).toBe(true);
  });
});

test.describe('mobile nav', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('hamburger button is visible on mobile', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('[data-mobile-nav-toggle]');
    await expect(toggle).toBeVisible();
  });

  test('drawer opens and shows nav links', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('[data-mobile-nav-toggle]');
    await toggle.click();
    const drawer = page.locator('[data-mobile-nav]');
    await expect(drawer).toBeVisible();
    await expect(page.getByRole('link', { name: /blog/i }).first()).toBeVisible();
  });

  test('drawer panel covers the full viewport height', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-mobile-nav-toggle]').click();
    const box = await page.locator('.mobile-nav-drawer__inner').boundingBox();
    expect(box?.y).toBe(0);
    expect(box?.height).toBe(812);
  });

  test('drawer closes with ESC', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('[data-mobile-nav-toggle]');
    await toggle.click();
    await page.keyboard.press('Escape');
    const drawer = page.locator('[data-mobile-nav]');
    await expect(drawer).toBeHidden();
  });

  test('drawer closes itself when the viewport widens to desktop', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('[data-mobile-nav-toggle]');
    await toggle.click();
    await expect(page.locator('[data-mobile-nav]')).toBeVisible();
    await page.setViewportSize({ width: 1024, height: 812 });
    await expect(page.locator('[data-mobile-nav]')).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
  });

  test('desktop nav is hidden on mobile', async ({ page }) => {
    await page.goto('/');
    const desktopNav = page.locator('.site-nav');
    await expect(desktopNav).toBeHidden();
  });
});

test.describe('desktop nav', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('site-nav is visible on desktop', async ({ page }) => {
    await page.goto('/');
    const nav = page.locator('.site-nav');
    await expect(nav).toBeVisible();
  });

  test('hamburger button is hidden on desktop', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('[data-mobile-nav-toggle]');
    await expect(toggle).toBeHidden();
  });
});
