import { test, expect, type Page } from '@playwright/test';

// Pages below come from the database. A missing one skips its test instead of
// failing it: the layout rule is what is under test, not the content.
const DIPLOMADO = '/courses/deep-learning/';
const COURSE = '/courses/astro-desde-cero/';
const ARTICLE_WITH_UPDATE = '/blog/deploy-sin-llaves-oidc-ssm-terraform-en-capas/';
const DOCS_REPO = '/docs/duck-kit';

// Skips only when the page does not exist (404). `skipOn502` is for /docs, where
// a GitHub outage answers 502; any other non-200 status fails the test.
async function open(page: Page, path: string, { skipOn502 = false } = {}): Promise<void> {
  const status = (await page.goto(path))?.status();
  test.skip(status === 404, `${path} is not available`);
  test.skip(skipOn502 && status === 502, `${path}: GitHub was unavailable`);
  expect(status, `${path} answered ${status}`).toBe(200);
}

const top = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => el.getBoundingClientRect().top);
const bottom = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => el.getBoundingClientRect().bottom);

test.describe('phone layout', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('the pinned course nav sits below the site header, not under it', async ({ page }) => {
    await open(page, DIPLOMADO);
    await page.evaluate(() => window.scrollTo(0, 1500));
    await expect
      .poll(async () => (await top(page, '.course-nav')) - (await bottom(page, '.site-header')))
      .toBeGreaterThanOrEqual(-1);
  });

  test('the home hero keeps its copy and buttons when the 3D scene does not run', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.hero__lede')).toBeVisible();
    await expect(page.locator('.hero__cta')).toBeVisible();
    await expect(page.locator('.hero__stats')).toBeVisible();
  });

  test('article byline items wrap as whole items, never mid-phrase', async ({ page }) => {
    await open(page, ARTICLE_WITH_UPDATE);
    const lines = await page.locator('.article-byline__meta > *').evaluateAll((items) =>
      items.map((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight))),
    );
    expect(lines.length).toBeGreaterThan(3); // date, reading time and the update note
    expect(Math.max(...lines)).toBe(1);
    const overflow = await page
      .locator('.article-byline__meta')
      .evaluate((el) => el.getBoundingClientRect().right - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('the docs menu is already collapsed before the page scripts run', async ({ page }) => {
    // Without the external scripts, only markup and inline code decide the
    // state — which is what the visitor sees on first paint.
    await page.route('**/*', (route) =>
      route.request().resourceType() === 'script' ? route.abort() : route.continue(),
    );
    await open(page, DOCS_REPO, { skipOn502: true });
    await expect(page.locator('#docs-tree-panel')).not.toHaveAttribute('open', /.*/);
  });
});

test.describe('desktop layout', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the course sidebar stays in view while the lessons scroll', async ({ page }) => {
    await open(page, COURSE);
    await page.evaluate(() => window.scrollTo(0, 900));
    await expect.poll(() => top(page, '.course-nav')).toBeGreaterThanOrEqual(0);
    expect(await top(page, '.course-nav')).toBeLessThan(200);
  });

  test('the docs menu stays open', async ({ page }) => {
    await page.route('**/*', (route) =>
      route.request().resourceType() === 'script' ? route.abort() : route.continue(),
    );
    await open(page, DOCS_REPO, { skipOn502: true });
    await expect(page.locator('#docs-tree-panel')).toHaveAttribute('open', /.*/);
  });
});
