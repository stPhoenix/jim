import { beforeEach, describe, expect, it } from 'vitest';
import { noticeCalls, resetNoticeCalls } from '../../mocks/obsidian';
import { notify, notifyStart } from '@/adapters/notify';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { DEFAULT_NOTIFICATIONS_STATE, useNotificationsStore } from '@/state/notificationsStore';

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
    useNotificationsStore.setState({ ...DEFAULT_NOTIFICATIONS_STATE });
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

  it('also pushes the message into the notifications store', () => {
    notify('Imported 12 rows', 'info', { logger, event: 'import.csv' });

    const entries = useNotificationsStore.getState().entries;
    expect(entries).toHaveLength(1);
    expect(entries[0]?.message).toBe('Imported 12 rows');
    expect(entries[0]?.tone).toBe('info');
    expect(entries[0]?.event).toBe('import.csv');
    expect(entries[0]?.running).toBe(false);
  });
});

describe('notifyStart', () => {
  let sink: MemorySink;
  let logger: Logger;

  beforeEach(() => {
    sink = new MemorySink();
    logger = new Logger({ sink, clock: () => new Date('2026-05-10T12:00:00.000Z') });
    resetNoticeCalls();
    useNotificationsStore.setState({ ...DEFAULT_NOTIFICATIONS_STATE });
  });

  it('pushes a running info entry and does not show a Notice yet', () => {
    notifyStart('Importing CSV…', { logger, event: 'import.csv' });

    expect(noticeCalls).toEqual([]);
    const entries = useNotificationsStore.getState().entries;
    expect(entries).toHaveLength(1);
    expect(entries[0]?.running).toBe(true);
    expect(entries[0]?.tone).toBe('info');
    expect(entries[0]?.message).toBe('Importing CSV…');
  });

  it('finish flips entry to done, updates tone and message, and shows a Notice', () => {
    const handle = notifyStart('Importing CSV…', { logger, event: 'import.csv' });
    handle.finish('success', 'Imported 12 rows');

    const entry = useNotificationsStore.getState().entries[0];
    expect(entry?.running).toBe(false);
    expect(entry?.tone).toBe('success');
    expect(entry?.message).toBe('Imported 12 rows');
    expect(noticeCalls).toEqual([['Imported 12 rows', undefined]]);
  });

  it('finish is idempotent — second call is a no-op', () => {
    const handle = notifyStart('Importing CSV…', { logger, event: 'import.csv' });
    handle.finish('success', 'Done');
    handle.finish('error', 'Should be ignored');

    const entry = useNotificationsStore.getState().entries[0];
    expect(entry?.tone).toBe('success');
    expect(entry?.message).toBe('Done');
    expect(noticeCalls).toHaveLength(1);
  });

  it('finish error logs at error level', async () => {
    const handle = notifyStart('Retention sweep…', { logger, event: 'retention' });
    handle.finish('error', 'Retention sweep failed.');
    await flush();

    const errorLine = sink.lines.find((l) => l.includes('[error] retention'));
    expect(errorLine).toBeDefined();
  });
});

function flush(): Promise<void> {
  return new Promise((r) => setImmediate(r));
}
