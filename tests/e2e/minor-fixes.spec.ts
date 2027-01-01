import { test, expect } from '@playwright/test';

// Minor fixes from the frontend audit (#41, S4). Phone-sized: that is where they were found.
test.use({ viewport: { width: 390, height: 844 } });

test.describe('reading time on the home', () => {
  test('a recent-article card shows the same minutes as the blog list', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('.post-list .blog-card').first();
    test.skip((await card.count()) === 0, 'no recent articles');
    const href = await card.getAttribute('href');
    const minutes = (await card.locator('.blog-card__meta span').last().innerText()).trim();

    await page.goto('/blog');
    const same = page.locator(`.post-list .blog-card[href="${href}"]`).first();
    test.skip((await same.count()) === 0, 'article is not on the first blog page');
    expect((await same.locator('.blog-card__meta span').last().innerText()).trim()).toBe(minutes);
  });
});

test.describe('code blocks', () => {
  test('a block starts and ends on its first and last real line', async ({ page }) => {
    await page.goto('/blog');
    const hrefs = await page.locator('.post-list .blog-card').evaluateAll((els) =>
      els.map((e) => e.getAttribute('href')),
    );
    for (const href of hrefs) {
      await page.goto(href!);
      const code = page.locator('.code-block pre').first();
      if ((await code.count()) === 0) continue;
      const text = await code.evaluate((el) => (el as HTMLElement).textContent ?? '');
      expect(text).not.toMatch(/^\s*\n/);
      expect(text).not.toMatch(/\n\s*$/);
      return;
    }
    test.skip(true, 'no article with a code block on the first blog page');
  });
});

test.describe('no-content fallback color', () => {
  test('the fallback paragraph wrapper uses a valid color', async ({ page }) => {
    // The rule is scoped CSS inside the article page; read the served CSS instead of needing an empty article.
    await page.goto('/blog');
    const href = await page.locator('.post-list .blog-card').first().getAttribute('href');
    const res = await page.request.get(href!);
    const html = await res.text();
    expect(html).not.toContain('rgb(var(--text))');
  });
});

test.describe('site defaults', () => {
  test('/rss.xml channel title and description are not template leftovers', async ({ request }) => {
    const res = await request.get('/rss.xml');
    expect(res.status()).toBe(200);
    const xml = await res.text();
    const channel = xml.split('<item>')[0];
    expect(channel).not.toContain('Blog Dev');
    expect(channel).not.toContain('Welcome to my website');
  });
});

test.describe('CourseNav after a resize', () => {
  test('closing the list on a phone and widening the window shows the sessions again', async ({ page }) => {
    await page.goto('/courses');
    const link = page.locator('main a[href^="/courses/"]:not([href$="/sections/"])').first();
    test.skip((await link.count()) === 0, 'no course page');
    await page.goto((await link.getAttribute('href'))!);
    const details = page.locator('.course-nav__details').first();
    test.skip((await details.count()) === 0, 'course page without a nav');

    await details.locator('summary').click();
    await expect(details).not.toHaveAttribute('open', '');
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(details.locator('.course-nav__item').first()).toBeVisible();
  });
});

test.describe('blog search follow-ups', () => {
  test('a search page is noindex,follow and the plain list is not', async ({ page }) => {
    await page.goto('/blog?q=a');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    await page.goto('/blog');
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  });

  test('/blog?page=2 redirects to the canonical pager URL', async ({ page }) => {
    await page.goto('/blog?page=2');
    expect(new URL(page.url()).pathname).toBe('/blog/page/2');
  });

  test('page=1, junk and search pages are left alone', async ({ page }) => {
    for (const url of ['/blog?page=1', '/blog?page=abc', '/blog?page=0', '/blog?page=99999999999999999999999', '/blog?q=a&page=2']) {
      await page.goto(url);
      expect(new URL(page.url()).pathname, url).toBe('/blog');
    }
  });
});

test.describe('long content inside an article', () => {
  test('a long URL and a wide table do not widen the page', async ({ page }) => {
    await page.goto('/blog');
    await page.goto((await page.locator('.post-list .blog-card').first().getAttribute('href'))!);
    await page.evaluate(() => {
      const prose = document.querySelector('.prose')!;
      const p = document.createElement('p');
      p.textContent = 'https://example.com/' + 'a'.repeat(300);
      const table = document.createElement('table');
      table.innerHTML = `<tr>${'<td>wide-cell-content-here</td>'.repeat(12)}</tr>`;
      prose.append(p, table);
    });
    const { scroll, client } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(scroll).toBeLessThanOrEqual(client);
    // The table must scroll sideways instead of squeezing its columns and breaking words.
    const cell = await page.evaluate(() => {
      const prose = document.querySelector('.prose')!;
      const t = document.createElement('table');
      const words = ['Herramienta', 'Descripcion', 'Comando', 'Resultado', 'Observaciones', 'Alternativa'];
      t.innerHTML = `<tr>${words.map((w) => `<th>${w}</th>`).join('')}</tr>`;
      prose.append(t);
      const th = t.querySelector('th')!;
      const probe = document.createElement('span');
      probe.textContent = words[0];
      probe.style.whiteSpace = 'nowrap';
      th.append(probe);
      const wordWidth = probe.getBoundingClientRect().width;
      probe.remove();
      return { width: th.getBoundingClientRect().width, wordWidth };
    });
    expect(cell.width).toBeGreaterThanOrEqual(cell.wordWidth);
  });
});

test.describe('theme toggle', () => {
  test('with dark stored the icon is the sun at first paint, before any script runs', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('site-mode', 'dark'));
    // Abort the bundled scripts: the icon must come from CSS, not from the toggle script.
    await page.route(/\.(js|ts)(\?.*)?$|\/@vite\/|\/node_modules\//, (r) => r.abort());
    await page.goto('/blog', { waitUntil: 'domcontentloaded' });
    const shown = await page.locator('.mode-toggle').first().evaluate((el) =>
      Array.from(el.querySelectorAll<HTMLElement>('[data-mode-icon] > *'))
        .filter((s) => getComputedStyle(s).display !== 'none')
        .map((s) => s.textContent?.trim()),
    );
    expect(shown).toEqual(['☀']);
  });
});

test.describe('exam history', () => {
  test('an in-progress attempt links to its attempt page', async ({ page, context }) => {
    await page.goto('/exams');
    const link = page.locator('main a[href^="/exams/"]').first();
    test.skip((await link.count()) === 0, 'no exam');
    const href = (await link.getAttribute('href'))!;
    await page.goto(href);
    // Same entry point a visitor uses: start an attempt, leave it unsubmitted, come back.
    await page.getByRole('button', { name: 'Comenzar examen' }).click();
    await page.waitForURL(/\/attempt\/\d+/);
    const attemptPath = new URL(page.url()).pathname;
    await page.goto(href);
    const pending = page.locator('.history-item', { hasText: 'En progreso' }).first();
    await expect(pending.locator('a')).toHaveAttribute('href', attemptPath);
    void context;
  });
});

test.describe('docs search results on phones', () => {
  test('the results dropdown is not clipped by the sidebar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const index = await page.goto('/docs');
    // GitHub rate-limits the unauthenticated dev server; nothing to check without the docs.
    test.skip(index?.status() === 502, 'GitHub did not answer for /docs');
    const href = await page.locator('main a[href^="/docs/"]').first().getAttribute('href');
    const doc = await page.goto(href!);
    test.skip(doc?.status() === 502, 'GitHub did not answer for the doc page');
    const input = page.locator('.docs-search input').first();
    test.skip((await input.count()) === 0, 'docs page without search');
    await page.locator('#docs-tree-panel').evaluate((d) => ((d as HTMLDetailsElement).open = true));
    await input.fill('a');
    const list = page.locator('#docs-search-results');
    await expect(list.locator('a').first()).toBeVisible();
    // The pixel just inside the dropdown's bottom edge must belong to the dropdown.
    const owned = await list.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.bottom - 3);
      return !!hit && el.contains(hit);
    });
    expect(owned).toBe(true);
  });
});
