import { describe, expect, it } from 'vitest';
import { formatLine } from '@/logging/format';

describe('formatLine', () => {
  const fixedDate = new Date('2026-05-10T12:00:00.000Z');

  it('formats an entry with payload as ISO ts + level + event + JSON', () => {
    const line = formatLine({
      timestamp: fixedDate,
      level: 'info',
      event: 'import.csv',
      payload: { rows: 100, durationMs: 50 },
    });

    expect(line).toBe('2026-05-10T12:00:00.000Z [info] import.csv {"rows":100,"durationMs":50}\n');
  });

  it('omits the payload chunk when payload is undefined', () => {
    const line = formatLine({
      timestamp: fixedDate,
      level: 'warn',
      event: 'plugin.loaded',
      payload: undefined,
    });

    expect(line).toBe('2026-05-10T12:00:00.000Z [warn] plugin.loaded\n');
  });

  it('omits the payload chunk when payload is empty', () => {
    const line = formatLine({
      timestamp: fixedDate,
      level: 'debug',
      event: 'noop',
      payload: {},
    });

    expect(line).toBe('2026-05-10T12:00:00.000Z [debug] noop\n');
  });
});
