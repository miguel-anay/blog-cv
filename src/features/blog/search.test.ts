import { describe, it, expect } from 'vitest';
import { filterArticles, normalizeQuery, MAX_QUERY_LENGTH, fetchAllArticles, searchOutcome } from './search';

const items = [
  { title: 'Código limpio', description: 'Notas', tags: ['clean'], categories: [{ name: 'Backend', slug: 'backend' }] },
  { title: 'Infra', description: 'Terraform en AWS', tags: null, categories: [] },
  { title: 'Otro', description: null, tags: ['Astro'], categories: [{ name: 'Frontend', slug: 'frontend' }] },
];

describe('filterArticles', () => {
  it('matches case- and accent-insensitively on the title', () => {
    expect(filterArticles(items, 'CODIGO')).toEqual([items[0]]);
  });
  it('matches the description, tags and category names', () => {
    expect(filterArticles(items, 'terraform')).toEqual([items[1]]);
    expect(filterArticles(items, 'astro')).toEqual([items[2]]);
    expect(filterArticles(items, 'backend')).toEqual([items[0]]);
  });
  it('returns everything for an empty or blank query', () => {
    expect(filterArticles(items, '   ')).toEqual(items);
  });
  it('returns nothing when no field matches', () => {
    expect(filterArticles(items, 'zzzz')).toEqual([]);
  });
});

describe('normalizeQuery', () => {
  it('trims and caps the length', () => {
    expect(normalizeQuery('  hola  ')).toBe('hola');
    expect(normalizeQuery('a'.repeat(500))).toHaveLength(MAX_QUERY_LENGTH);
    expect(normalizeQuery(null)).toBe('');
  });
});

describe('normalizeQuery code points', () => {
  it('never leaves a lone surrogate when the cut falls inside an emoji', () => {
    const out = normalizeQuery('a'.repeat(199) + '😀' + 'b');
    expect(() => encodeURIComponent(out)).not.toThrow();
    expect(out.isWellFormed()).toBe(true);
    expect([...out]).toHaveLength(MAX_QUERY_LENGTH);
  });
});

describe('fetchAllArticles', () => {
  const fake = (total: number, calls: number[]) => async (page: number, pageSize: number) => {
    calls.push(page);
    const from = (page - 1) * pageSize;
    const n = Math.max(0, Math.min(pageSize, total - from));
    return { data: Array.from({ length: n }, (_, i) => from + i), meta: { total } };
  };

  it('keeps reading pages until meta.total rows are loaded', async () => {
    const calls: number[] = [];
    const rows = await fetchAllArticles(fake(2500, calls), 1000);
    expect(calls).toEqual([1, 2, 3]);
    expect(rows).toHaveLength(2500);
  });
  it('makes a single call when there is nothing', async () => {
    const calls: number[] = [];
    expect(await fetchAllArticles(fake(0, calls), 1000)).toEqual([]);
    expect(calls).toHaveLength(1);
  });
  it('stops on an empty page before reaching the total', async () => {
    let n = 0;
    const rows = await fetchAllArticles(async () => {
      n++;
      return { data: n === 1 ? [1, 2] : [], meta: { total: 99 } };
    }, 10);
    expect(rows).toEqual([1, 2]);
    expect(n).toBe(2);
  });
});

describe('searchOutcome', () => {
  it('reports results when something matched', () => {
    expect(searchOutcome(12, 3)).toBe('results');
  });
  it('reports no-matches when articles loaded but none matched', () => {
    expect(searchOutcome(12, 0)).toBe('no-matches');
  });
  it('reports unavailable when no article could be loaded at all', () => {
    expect(searchOutcome(0, 0)).toBe('unavailable');
  });
});
