import { describe, expect, it } from 'vitest';
import { fuzzyMatch } from '@/util/fuzzyMatch';

describe('fuzzyMatch', () => {
  it('empty query matches everything with score 0', () => {
    expect(fuzzyMatch('', 'anything')).toEqual({ matched: true, score: 0 });
    expect(fuzzyMatch('   ', 'anything')).toEqual({ matched: true, score: 0 });
  });

  it('exact substring matches and scores higher than scattered subsequence', () => {
    const exact = fuzzyMatch('grocer', 'Grocery store');
    const scattered = fuzzyMatch('grocer', 'Garage Repair Order Cer');
    expect(exact.matched).toBe(true);
    expect(scattered.matched).toBe(true);
    expect(exact.score).toBeGreaterThan(scattered.score);
  });

  it('case-insensitive', () => {
    expect(fuzzyMatch('GRC', 'Groceries').matched).toBe(true);
    expect(fuzzyMatch('grc', 'GROCERIES').matched).toBe(true);
  });

  it('returns no-match when chars missing or out of order', () => {
    expect(fuzzyMatch('xyz', 'Groceries').matched).toBe(false);
    expect(fuzzyMatch('grx', 'Groceries').matched).toBe(false);
    expect(fuzzyMatch('seg', 'Groceries').matched).toBe(false);
  });

  it('word-boundary starts boost score', () => {
    const startOfWord = fuzzyMatch('rep', 'Garage Repair');
    const midWord = fuzzyMatch('rep', 'Therapyepilogue');
    expect(startOfWord.score).toBeGreaterThan(midWord.score);
  });

  it('subsequence with all chars matches', () => {
    expect(fuzzyMatch('grc', 'Groceries').matched).toBe(true);
    expect(fuzzyMatch('grc', 'Garage repair coffee').matched).toBe(true);
  });
});
