import { test, expect } from '@playwright/test';

// Broken links and pages (#40, S3): 404 page, blog search, pagination, About share links, category bars.

test.describe('404 page', () => {
  for (const url of [
    '/blog/no-existe-xyz',
    '/blog/category/no-existe-xyz',
    '/courses/no-existe-xyz',
    '/exams/no-existe-xyz',
    '/no-existe-xyz',
  ]) {
    test(`${url} answers 404 with the site shell and a way home`, async ({ page }) => {
      const res = await page.goto(url);
      expect(res?.status()).toBe(404);
      await expect(page.locator('.site-header').first()).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('main a[href="/"]').first()).toBeVisible();
      await expect(page.locator('main a[href="/blog"]').first()).toBeVisible();
    });
  }
});

test.describe('blog search', () => {
  test('a word from an existing title returns that article and keeps the typed value', async ({ page }) => {
    await page.goto('/blog');
    const firstTitle = (await page.locator('.post-list .blog-card__title').first().innerText()).trim();
    const word = firstTitle.split(/\s+/).filter((w) => w.length >= 5)[0] ?? firstTitle.split(/\s+/)[0];
    await page.goto(`/blog?q=${encodeURIComponent(word.toUpperCase())}`);
    await expect(page.locator('.post-list')).toContainText(firstTitle);
    await expect(page.locator('input[name="q"]')).toHaveValue(word.toUpperCase());
    await expect(page.locator('.posts-count')).toContainText(/\d+ resultados? para/);
  });

  test('a nonsense query shows the empty state with a link to clear it', async ({ page }) => {
    const res = await page.goto('/blog?q=zzqqxxnoexiste');
    expect(res?.status()).toBe(200);
    await expect(page.locator('.post-list .blog-card')).toHaveCount(0);
    const empty = page.locator('.search-empty');
    await expect(empty).toBeVisible();
    await expect(empty.locator('a[href="/blog"]')).toBeVisible();
  });

  test('no query shows the list as before and no kbd hint', async ({ page }) => {
    await page.goto('/blog');
    expect(await page.locator('.post-list .blog-card').count()).toBeGreaterThan(0);
    await expect(page.locator('.search .kbd')).toHaveCount(0);
  });
});

test.describe('blog pagination', () => {
  test('page 1 links to the next page and page 2 links back without a next link', async ({ page }) => {
    await page.goto('/blog');
    const pager = page.locator('nav.pager');
    const info = (await pager.locator('.pager__info').innerText()).match(/de (\d+)/);
    const totalPages = info ? Number(info[1]) : 1;
    test.skip(totalPages < 2, 'needs at least 2 pages of data');

    await expect(pager.getByText('← Anterior')).not.toHaveAttribute('href', /.*/);
    const next = pager.getByRole('link', { name: /Siguiente/ });
    await expect(next).toBeVisible();
    await next.click();
    await expect(page).toHaveURL(/\/blog\/page\/2$/);

    const pager2 = page.locator('nav.pager');
    await expect(pager2.getByRole('link', { name: /Anterior/ })).toBeVisible();
    if (totalPages === 2) {
      await expect(pager2.getByRole('link', { name: /Siguiente/ })).toHaveCount(0);
    }
  });
});

test.describe('about share links', () => {
  test('share links use the canonical site and never the blog subdomain', async ({ page }) => {
    await page.goto('/about');
    const hrefs = await page.locator('.share-actions a').evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).href));
    expect(hrefs.length).toBeGreaterThanOrEqual(3);
    for (const href of hrefs) {
      expect(href).toMatch(/miguel-anay\.nom\.pe(%2F|\/)about/);
      expect(href).not.toContain('blog.miguel-anay.nom.pe');
    }
  });
});

test.describe('category bars', () => {
  test('bars on /blog/categories have width without JavaScript', async ({ page }) => {
    await page.route('**/*', (route) => (route.request().resourceType() === 'script' ? route.abort() : route.continue()));
    const res = await page.goto('/blog/categories');
    expect(res?.status()).toBe(200);
    const bars = page.locator('.cat-cell__bar-fill');
    expect(await bars.count()).toBeGreaterThan(0);
    const widths = await bars.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    expect(widths.some((w) => w > 0)).toBe(true);
  });

  test('bars on the home end filled after the animation', async ({ page }) => {
    await page.goto('/');
    const bars = page.locator('.cat-cell__bar-fill');
    test.skip((await bars.count()) === 0, 'home has no categories in the database');
    await bars.first().scrollIntoViewIfNeeded();
    await expect
      .poll(async () => bars.first().evaluate((e) => e.getBoundingClientRect().width), { timeout: 5000 })
      .toBeGreaterThan(0);
  });
});

test.describe('home newsletter block', () => {
  test('has no dead subscribe form and offers RSS instead', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('form[action="/newsletter/subscribe"]')).toHaveCount(0);
    const rss = page.locator('.cta-newsletter a[href="/rss.xml"]');
    await expect(rss).toHaveCount(1);
    const res = await page.request.get('/rss.xml');
    expect(res.status()).toBe(200);
  });
});

test.describe('cv buttons', () => {
  test('/cv links to /cv.json and no longer to /cv.pdf', async ({ page }) => {
    await page.goto('/cv');
    await expect(page.locator('a[href="/cv.json"]')).toHaveCount(1);
    await expect(page.locator('a[href="/cv.pdf"]')).toHaveCount(0);
  });

  test('/cv.json answers JSON that contains the name shown on /cv', async ({ page }) => {
    await page.goto('/cv');
    const name = (await page.locator('h1.cv-name').innerText()).trim();
    const res = await page.request.get('/cv.json');
    test.skip(res.status() === 503, 'CV data unavailable in the database');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/json');
    const body = await res.json();
    expect(JSON.stringify(body)).toContain(name);
    expect(body.personal.nombre).toBe(name);
  });
});

test.describe('blog search pagination', () => {
  test('a query matching more than one page keeps q in the pager links', async ({ page }) => {
    // A single letter present in nearly every title/description gives more than 10 hits only with
    // enough data; skip when the real data cannot produce a second page.
    await page.goto('/blog?q=e');
    const pager = page.locator('nav.pager');
    test.skip((await pager.count()) === 0, 'the real data has fewer than 11 matches');
    const next = pager.getByRole('link', { name: /Siguiente/ });
    await expect(next).toHaveAttribute('href', /q=e/);
  });
});

test.describe('social preview image', () => {
  test('the default og:image points at a file the site serves', async ({ page }) => {
    await page.goto('/');
    const image = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(image).toBeTruthy();
    const response = await page.request.get(new URL(image!).pathname);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('image/png');
  });
});

test.describe('blog search robustness', () => {
  test('a query cut in the middle of an emoji answers 200', async ({ page }) => {
    const res = await page.goto(`/blog?q=${'a'.repeat(199)}${encodeURIComponent('😀')}b`);
    expect(res?.status()).toBe(200);
  });

  test('the placeholder names only what is searched', async ({ page }) => {
    await page.goto('/blog');
    await expect(page.locator('input[name="q"]')).toHaveAttribute('placeholder', 'Buscar por título, descripción o categoría');
  });
});
