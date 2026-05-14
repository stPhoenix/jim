import { describe, expect, it } from 'vitest';
import { compareTokensConstantTime, extractBearer, isAuthorized } from '@/mcp/authMiddleware';

const TOKEN = '550e8400-e29b-41d4-a716-446655440000';

describe('mcp.authMiddleware', () => {
  it('extractBearer parses standard "Bearer <token>" syntax', () => {
    expect(extractBearer(`Bearer ${TOKEN}`)).toBe(TOKEN);
    expect(extractBearer(`Bearer    ${TOKEN}   `)).toBe(TOKEN);
    expect(extractBearer('BeArEr foo')).toBe(null);
    expect(extractBearer('Token foo')).toBe(null);
    expect(extractBearer(null)).toBe(null);
    expect(extractBearer(undefined)).toBe(null);
  });

  it('extractBearer rejects tokens with embedded whitespace', () => {
    expect(extractBearer(`Bearer ${TOKEN} extra`)).toBe(null);
    expect(extractBearer(`Bearer ${TOKEN}\tmore`)).toBe(null);
  });

  it('extractBearer rejects empty token', () => {
    expect(extractBearer('Bearer ')).toBe(null);
    expect(extractBearer('Bearer    ')).toBe(null);
  });

  it('compareTokensConstantTime rejects different-length tokens', () => {
    expect(compareTokensConstantTime('abc', 'abcd')).toBe(false);
  });

  it('compareTokensConstantTime returns true only on exact match', () => {
    expect(compareTokensConstantTime(TOKEN, TOKEN)).toBe(true);
    const tampered = TOKEN.slice(0, -1) + 'a';
    expect(compareTokensConstantTime(tampered, TOKEN)).toBe(false);
  });

  it('compareTokensConstantTime cost is independent of mismatch position', () => {
    const earlyMismatch = 'X' + TOKEN.slice(1);
    const lateMismatch = TOKEN.slice(0, -1) + 'X';
    const measure = (a: string, b: string): number => {
      const start = process.hrtime.bigint();
      for (let i = 0; i < 50_000; i++) compareTokensConstantTime(a, b);
      const end = process.hrtime.bigint();
      return Number(end - start);
    };
    const tEarly = measure(earlyMismatch, TOKEN);
    const tLate = measure(lateMismatch, TOKEN);
    const ratio = Math.max(tEarly, tLate) / Math.max(1, Math.min(tEarly, tLate));
    expect(ratio).toBeLessThan(3);
  });

  it('isAuthorized rejects missing token / wrong header / null expected', () => {
    expect(isAuthorized(null, TOKEN)).toBe(false);
    expect(isAuthorized('Bearer wrong', TOKEN)).toBe(false);
    expect(isAuthorized(`Bearer ${TOKEN}`, null)).toBe(false);
    expect(isAuthorized(`Bearer ${TOKEN}`, TOKEN)).toBe(true);
  });
});
