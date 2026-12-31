export const MAX_QUERY_LENGTH = 200;

/** Trim and cap the raw `?q=` value so a crafted URL cannot force huge comparisons. */
export function normalizeQuery(raw: string | null | undefined): string {
  // Cut by code point: slicing UTF-16 units can leave a lone surrogate that makes
  // encodeURIComponent throw. toWellFormed replaces any stray one defensively.
  return [...(raw ?? '').trim()].slice(0, MAX_QUERY_LENGTH).join('').toWellFormed();
}

/** Lowercase and strip diacritics so "Código" matches "codigo". */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

interface Searchable {
  title?: string | null;
  description?: string | null;
  tags?: unknown;
  categories?: Array<{ name?: string | null; slug?: string | null }> | null;
}

/** Keep the articles whose title, description, tags or categories contain the query. */
export function filterArticles<T extends Searchable>(items: T[], rawQuery: string): T[] {
  const q = fold(normalizeQuery(rawQuery));
  if (!q) return items;
  return items.filter((a) => {
    const tags = Array.isArray(a.tags) ? a.tags.map(String) : [];
    const cats = (a.categories ?? []).flatMap((c) => [c.name ?? '', c.slug ?? '']);
    return fold([a.title ?? '', a.description ?? '', ...tags, ...cats].join(' \n ')).includes(q);
  });
}

interface Page<T> {
  data: T[];
  meta: { total: number };
}

/** Read every page through the given fetcher until `meta.total` rows are loaded. */
export async function fetchAllArticles<T>(
  fetchPage: (page: number, pageSize: number) => Promise<Page<T>>,
  pageSize = 1000,
): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const res = await fetchPage(page, pageSize);
    rows.push(...res.data);
    // An empty page means the source gave up (e.g. a DB error): stop instead of looping.
    if (res.data.length === 0 || rows.length >= res.meta.total) return rows;
  }
}

/**
 * Zero articles loaded means the data source failed (getArticles swallows DB errors),
 * which must not be presented as "no matches for your query".
 */
export function searchOutcome(loaded: number, matches: number): 'results' | 'no-matches' | 'unavailable' {
  if (loaded === 0) return 'unavailable';
  return matches === 0 ? 'no-matches' : 'results';
}
