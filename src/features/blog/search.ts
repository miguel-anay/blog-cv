export const MAX_QUERY_LENGTH = 200;

/** Trim and cap the raw `?q=` value so a crafted URL cannot force huge comparisons. */
export function normalizeQuery(raw: string | null | undefined): string {
  return (raw ?? '').trim().slice(0, MAX_QUERY_LENGTH);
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
