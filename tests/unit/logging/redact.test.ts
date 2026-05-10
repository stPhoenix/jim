import { describe, expect, it } from 'vitest';
import { redact } from '@/logging/redact';
import { DEFAULT_REDACT_KEYS } from '@/logging/types';

describe('redact', () => {
  it('returns undefined when payload is undefined', () => {
    expect(redact(undefined, DEFAULT_REDACT_KEYS)).toBeUndefined();
  });

  it('returns the same reference when no key is blocked', () => {
    const payload = { rows: 100, durationMs: 50 };

    const result = redact(payload, DEFAULT_REDACT_KEYS);

    expect(result).toBe(payload);
  });

  it('strips redact keys but keeps other fields', () => {
    const payload = {
      rows: 100,
      description: 'rent',
      original_amount: '-1234.56',
      account: 'Checking',
      category: 'Housing',
    };

    const result = redact(payload, DEFAULT_REDACT_KEYS);

    expect(result).toEqual({ rows: 100 });
  });

  it('only removes keys from the supplied list', () => {
    const payload = { description: 'X', amount: 100 };

    const result = redact(payload, ['description']);

    expect(result).toEqual({ amount: 100 });
  });
});
