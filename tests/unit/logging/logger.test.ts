import { describe, expect, it } from 'vitest';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

const fixedClock = () => new Date('2026-05-10T12:00:00.000Z');

describe('Logger', () => {
  it('writes a single structured line for logger.info(event, payload)', async () => {
    const sink = new MemorySink();
    const logger = new Logger({ sink, clock: fixedClock });

    logger.info('import.csv', { rows: 100, durationMs: 50 });
    await flush();

    expect(sink.lines).toHaveLength(1);
    expect(sink.lines[0]).toBe(
      '2026-05-10T12:00:00.000Z [info] import.csv {"rows":100,"durationMs":50}\n',
    );
  });

  it('strips redact keys from info+ payloads (PII gate)', async () => {
    const sink = new MemorySink();
    const logger = new Logger({ sink, clock: fixedClock });

    logger.info('txn.update', { description: 'X', rows: 1 });
    await flush();

    expect(sink.lines[0]).toBe('2026-05-10T12:00:00.000Z [info] txn.update {"rows":1}\n');
    expect(sink.lines[0]).not.toContain('description');
  });

  it('writes the full payload at debug level', async () => {
    const sink = new MemorySink();
    const logger = new Logger({ sink, minLevel: 'debug', clock: fixedClock });

    logger.debug('txn.update', { description: 'X', amount: 100 });
    await flush();

    expect(sink.lines[0]).toContain('"description":"X"');
    expect(sink.lines[0]).toContain('"amount":100');
  });

  it('drops entries below minLevel', async () => {
    const sink = new MemorySink();
    const logger = new Logger({ sink, minLevel: 'warn', clock: fixedClock });

    logger.info('skipped', { x: 1 });
    logger.warn('kept', { x: 2 });
    await flush();

    expect(sink.lines).toHaveLength(1);
    expect(sink.lines[0]).toContain('[warn] kept');
  });

  it('reports sink errors via onSinkError without throwing', async () => {
    const failing: LogSink = { write: () => Promise.reject(new Error('disk full')) };
    const errors: unknown[] = [];
    const logger = new Logger({
      sink: failing,
      clock: fixedClock,
      onSinkError: (e) => errors.push(e),
    });

    logger.info('event', { a: 1 });
    await flush();

    expect(errors).toHaveLength(1);
    expect((errors[0] as Error).message).toBe('disk full');
  });
});

function flush(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}
