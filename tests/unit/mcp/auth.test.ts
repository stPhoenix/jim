import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateToken, isValidToken, maskToken } from '@/mcp/auth';

describe('mcp.auth', () => {
  it('generateToken returns UUIDv4-shaped string', () => {
    const t = generateToken();
    expect(isValidToken(t)).toBe(true);
  });

  it('generateToken is non-repeating across calls', () => {
    const tokens = new Set(Array.from({ length: 20 }, () => generateToken()));
    expect(tokens.size).toBe(20);
  });

  it('isValidToken rejects malformed values', () => {
    expect(isValidToken('not-a-uuid')).toBe(false);
    expect(isValidToken('')).toBe(false);
    expect(isValidToken(null)).toBe(false);
    expect(isValidToken(123)).toBe(false);
    expect(isValidToken('550e8400-e29b-11d4-a716-446655440000')).toBe(false);
  });

  it('maskToken returns fixed-length mask for any token', () => {
    expect(maskToken(null)).toBe('');
    expect(maskToken('')).toBe('');
    const masked = maskToken('550e8400-e29b-41d4-a716-446655440000');
    expect(masked).toMatch(/^•+$/);
    expect(masked.length).toBe(32);
  });

  describe('fallback path', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('uses crypto.getRandomValues when randomUUID missing', () => {
      const realCrypto = (globalThis as { crypto?: Crypto }).crypto!;
      vi.stubGlobal('crypto', {
        getRandomValues: realCrypto.getRandomValues.bind(realCrypto),
      });
      const t = generateToken();
      expect(isValidToken(t)).toBe(true);
    });

    it('throws when no secure RNG is available', () => {
      vi.stubGlobal('crypto', {});
      expect(() => generateToken()).toThrow(/Secure RNG unavailable/);
    });
  });
});
