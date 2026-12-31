import { test, expect, type Page } from '@playwright/test';

// Loading and polish (#39, S2). Phone-sized: that is where the audit found these.
test.use({ viewport: { width: 390, height: 844 } });

// Same contrast maths as WCAG 2.x, run in the page against what is really painted.
async function contrastOf(page: Page, selector: string): Promise<number> {
  return page.locator(selector).first().evaluate((el) => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    // Effective background: first ancestor whose background is not transparent.
    let node: Element | null = el;
    let bg = [255, 255, 255];
    while (node) {
      const c = parse(getComputedStyle(node).backgroundColor);
      if (c.length >= 3 && (c.length === 3 || c[3] > 0)) {
        bg = c.slice(0, 3);
        break;
      }
      node = node.parentElement;
    }
    const fg = parse(getComputedStyle(el).color).slice(0, 3);
    const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    return (hi + 0.05) / (lo + 0.05);
  });
}

test.describe('hero copy when the 3D scene cannot run', () => {
  test('a device without WebGL keeps the buttons on the phone hero', async ({ page }) => {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
        if (type === 'webgl' || type === 'webgl2') return null;
        return (real as (...a: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof real;
    });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-hero-static', /.*/);
    await expect(page.locator('.hero__cta').first()).toBeVisible();
    await expect(page.locator('.hero__lede')).toBeVisible();
  });
});

test.describe('fonts do not block rendering', () => {
  test('the head preconnects and links the stylesheet instead of @import', async ({ page }) => {
    await page.goto('/');
    const head = page.locator('head');
    await expect(head.locator('link[rel="preconnect"][href="https://fonts.googleapis.com"]')).toHaveCount(1);
    const gstatic = head.locator('link[rel="preconnect"][href="https://fonts.gstatic.com"]');
    await expect(gstatic).toHaveCount(1);
    await expect(gstatic).toHaveAttribute('crossorigin', /.*/);
    const sheet = head.locator('link[rel="stylesheet"][href^="https://fonts.googleapis.com/css2"]');
    await expect(sheet).toHaveCount(1);
    expect(await sheet.getAttribute('href')).toContain('display=swap');
  });
});

test.describe('intro animations never flash the text', () => {
  const PAGES: Array<[string, string]> = [
    ['/', '.hero__title'],
    ['/cv', '.cv-hero__l > *'],
    ['/about', '.about-title'],
  ];

  for (const [path, target] of PAGES) {
    test(`${path} hides the intro before paint and never leaves it hidden`, async ({ page }) => {
      // Page scripts never run: the safety net has to give the text back.
      await page.route('**/*', (route) =>
        route.request().resourceType() === 'script' ? route.abort() : route.continue(),
      );
      await page.goto(path);
      await expect(page.locator('html')).toHaveClass(/anim-pending/);
      await expect(page.locator(target).first()).toBeHidden();
      await expect(page.locator(target).first()).toBeVisible({ timeout: 6000 });
      await expect(page.locator('html')).not.toHaveClass(/anim-pending/);
    });

    test(`${path} ends visible when the scripts run`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator(target).first()).toBeVisible();
      await expect(page.locator('html')).not.toHaveClass(/anim-pending/);
      await expect(page.locator(target).first()).toHaveCSS('opacity', '1');
    });

    test(`${path} skips the hiding with reduced motion`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.route('**/*', (route) =>
        route.request().resourceType() === 'script' ? route.abort() : route.continue(),
      );
      await page.goto(path);
      await expect(page.locator('html')).not.toHaveClass(/anim-pending/);
      await expect(page.locator(target).first()).toBeVisible();
    });
  }
});

test.describe('dark mode color-scheme', () => {
  test('light by default', async ({ page }) => {
    await page.goto('/');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('light');
  });

  test('dark when the visitor chose dark', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('site-mode', 'dark'));
    await page.goto('/');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark');
  });
});

test.describe('text contrast in light mode', () => {
  test('post card category and date reach 4.5:1', async ({ page }) => {
    await page.goto('/blog');
    const card = page.locator('.blog-card__cat').first();
    test.skip((await card.count()) === 0, 'no published articles to measure');
    expect(await contrastOf(page, '.blog-card__cat')).toBeGreaterThanOrEqual(4.5);
    expect(await contrastOf(page, '.blog-card__meta')).toBeGreaterThanOrEqual(4.5);
  });

  test('the page-head eyebrow reaches 4.5:1', async ({ page }) => {
    await page.goto('/courses');
    expect(await contrastOf(page, '.page-head__eyebrow')).toBeGreaterThanOrEqual(4.5);
  });

  test('the accent text keeps its brand value in dark mode', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('site-mode', 'dark'));
    await page.goto('/blog');
    const value = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--accent-text').trim(),
    );
    expect(value.toLowerCase()).toBe('#00d4a4');
  });
});

test.describe('static images carry their size', () => {
  test('the about duck declares its intrinsic dimensions', async ({ page }) => {
    await page.goto('/about');
    const duck = page.locator('img.duck-img');
    await expect(duck).toHaveAttribute('width', '700');
    await expect(duck).toHaveAttribute('height', '517');
  });
});
