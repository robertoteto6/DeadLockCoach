import { describe, it, expect } from 'vitest';
import { fuzzyMatch, fuzzySearch, highlightMatch } from '../fuzzySearch';

describe('fuzzyMatch', () => {
  it('should return 1 for exact match', () => {
    expect(fuzzyMatch('hero', 'hero')).toBe(1);
  });

  it('should return 0.9 for starts with match', () => {
    expect(fuzzyMatch('hero', 'heroic')).toBe(0.9);
  });

  it('should return 0.8 for contains match', () => {
    expect(fuzzyMatch('hero', 'my hero')).toBe(0.8);
  });

  it('should return 0 for empty query', () => {
    expect(fuzzyMatch('', 'hero')).toBe(0);
  });

  it('should return 0 for empty target', () => {
    expect(fuzzyMatch('hero', '')).toBe(0);
  });

  it('should return similarity score for fuzzy match', () => {
    const score = fuzzyMatch('helo', 'hello');
    expect(score).toBeGreaterThan(0.5);
    expect(score).toBeLessThan(0.7);
  });

  it('should return 0 for very different strings', () => {
    expect(fuzzyMatch('xyz', 'abc')).toBe(0);
  });
});

describe('fuzzySearch', () => {
  const items = [
    { name: 'Abrams' },
    { name: 'Bebop' },
    { name: 'Calico' },
    { name: 'Drifter' },
    { name: 'Yamato' },
  ];

  it('should return empty array for empty query', () => {
    expect(fuzzySearch('', items)).toEqual([]);
  });

  it('should return matching items sorted by score', () => {
    const results = fuzzySearch('ab', items);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe('Abrams');
  });

  it('should use custom key function', () => {
    const itemsWithId = [
      { id: 'hero1', displayName: 'Abrams' },
      { id: 'hero2', displayName: 'Bebop' },
    ];
    const results = fuzzySearch('ab', itemsWithId, (item) => item.displayName);
    expect(results[0].displayName).toBe('Abrams');
  });
});

describe('highlightMatch', () => {
  it('should return original text when no match', () => {
    const result = highlightMatch('xyz', 'hello');
    expect(result).toEqual([{ text: 'hello', highlight: false }]);
  });

  it('should highlight matched part', () => {
    const result = highlightMatch('ell', 'hello');
    expect(result).toEqual([
      { text: 'h', highlight: false },
      { text: 'ell', highlight: true },
      { text: 'o', highlight: false },
    ]);
  });

  it('should handle empty query', () => {
    const result = highlightMatch('', 'hello');
    expect(result).toEqual([{ text: 'hello', highlight: false }]);
  });

  it('should not escape HTML since React handles it safely', () => {
    const result = highlightMatch('a', '<script>');
    expect(result[0].text).toBe('<script>');
  });
});
