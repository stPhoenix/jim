import { beforeEach, describe, expect, it } from 'vitest';
import { noticeCalls, resetNoticeCalls } from '../../mocks/obsidian';
import { notify } from '@/adapters/notify';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

describe('notify', () => {
  let sink: MemorySink;
  let logger: Logger;

  beforeEach(() => {
    sink = new MemorySink();
    logger = new Logger({ sink, clock: () => new Date('2026-05-10T12:00:00.000Z') });
    resetNoticeCalls();
  });

  it('shows an Obsidian Notice and emits a matching logger.error line for kind=error', async () => {
    notify('Import failed: row 14 amount invalid', 'error', { logger });
    await flush();

    expect(noticeCalls).toEqual([['Import failed: row 14 amount invalid', undefined]]);
    expect(sink.lines[0]).toContain('[error] notice');
    expect(sink.lines[0]).toContain('"message":"Import failed: row 14 amount invalid"');
  });

  it('does not include any stack trace text in the Notice', () => {
    notify('Import failed', 'error', { logger });

    const [shownMessage] = noticeCalls[0]!;
    expect(shownMessage).not.toMatch(/at \w+/);
    expect(shownMessage).not.toContain('Error:');
  });

  it('routes warn and info kinds to the matching logger level', async () => {
    notify('warning', 'warn', { logger });
    notify('hello', 'info', { logger });
    await flush();

    expect(sink.lines[0]).toContain('[warn] notice');
    expect(sink.lines[1]).toContain('[info] notice');
  });

  it('passes through the optional timeoutMs to Notice', () => {
    notify('msg', 'info', { logger, timeoutMs: 4000 });

    expect(noticeCalls[0]).toEqual(['msg', 4000]);
  });
});

function flush(): Promise<void> {
  return new Promise((r) => setImmediate(r));
}
