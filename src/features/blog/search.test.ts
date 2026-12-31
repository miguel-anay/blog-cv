import { describe, it, expect } from 'vitest';
import { filterArticles, normalizeQuery, MAX_QUERY_LENGTH } from './search';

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
