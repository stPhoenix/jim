import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Papa from 'papaparse';
import { SAMPLE_CSV } from '@/csv/sample';
import { validateCsvRows } from '@/csv/validate';

describe('SAMPLE_CSV roundtrip', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-10T00:00:00.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('parses cleanly via papaparse + csvRowSchema (AC4)', () => {
    const parsed = Papa.parse(SAMPLE_CSV, { header: true, skipEmptyLines: 'greedy' });
    expect(parsed.errors).toEqual([]);

    const result = validateCsvRows(parsed.data);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toHaveLength(6);
      expect(result.value[3]!.transfer_id).toBe('xfer-001');
      expect(result.value[5]!.transaction_id).toBe('sub-2026-04-15');
    }
  });
});
