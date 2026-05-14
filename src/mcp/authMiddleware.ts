import { timingSafeEqual } from 'node:crypto';

export const BEARER_PREFIX_RE = /^Bearer\s+(\S+)\s*$/;

export function extractBearer(authHeader: string | null | undefined): string | null {
  if (!authHeader) return null;
  const match = BEARER_PREFIX_RE.exec(authHeader);
  if (!match) return null;
  return match[1]!.trim();
}

export function compareTokensConstantTime(provided: string, expected: string): boolean {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  if (provided.length !== expected.length) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function isAuthorized(
  authHeader: string | null | undefined,
  expected: string | null,
): boolean {
  if (!expected) return false;
  const provided = extractBearer(authHeader);
  if (provided === null) return false;
  return compareTokensConstantTime(provided, expected);
}
