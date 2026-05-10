import { describe, expect, it, vi } from 'vitest';
import { downloadSampleCsv, type TextFileAdapter } from '@/adapters/sampleCsvDownloader';
import { SAMPLE_CSV, DEFAULT_SAMPLE_PATH } from '@/csv/sample';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

class MemoryTextAdapter implements TextFileAdapter {
  readonly files = new Map<string, string>();
  readonly dirs = new Set<string>();
  async exists(path: string): Promise<boolean> {
    return this.files.has(path) || this.dirs.has(path);
  }
  async mkdir(path: string): Promise<void> {
    this.dirs.add(path);
  }
  async write(path: string, data: string): Promise<void> {
    this.files.set(path, data);
  }
}

const logger = () => new Logger({ sink: new MemorySink() });

describe('downloadSampleCsv', () => {
  it('writes the sample to the default path on a fresh vault (AC1, AC3 byte match)', async () => {
    const adapter = new MemoryTextAdapter();
    const confirm = vi.fn(async () => true);

    const outcome = await downloadSampleCsv({
      adapter,
      content: SAMPLE_CSV,
      path: DEFAULT_SAMPLE_PATH,
      logger: logger(),
      confirmOverwrite: confirm,
    });

    expect(outcome).toEqual({ status: 'written', path: DEFAULT_SAMPLE_PATH });
    expect(adapter.files.get(DEFAULT_SAMPLE_PATH)).toBe(SAMPLE_CSV);
    expect(confirm).not.toHaveBeenCalled();
    expect(adapter.dirs.has('.jim/finance')).toBe(true);
  });

  it('aborts when the file exists and user declines (AC2 No path)', async () => {
    const adapter = new MemoryTextAdapter();
    adapter.files.set(DEFAULT_SAMPLE_PATH, 'old');
    const confirm = vi.fn(async () => false);

    const outcome = await downloadSampleCsv({
      adapter,
      content: SAMPLE_CSV,
      path: DEFAULT_SAMPLE_PATH,
      logger: logger(),
      confirmOverwrite: confirm,
    });

    expect(outcome).toEqual({ status: 'aborted', path: DEFAULT_SAMPLE_PATH });
    expect(adapter.files.get(DEFAULT_SAMPLE_PATH)).toBe('old');
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it('overwrites when the file exists and user confirms (AC2 Yes path)', async () => {
    const adapter = new MemoryTextAdapter();
    adapter.files.set(DEFAULT_SAMPLE_PATH, 'old');
    const confirm = vi.fn(async () => true);

    const outcome = await downloadSampleCsv({
      adapter,
      content: SAMPLE_CSV,
      path: DEFAULT_SAMPLE_PATH,
      logger: logger(),
      confirmOverwrite: confirm,
    });

    expect(outcome).toEqual({ status: 'written', path: DEFAULT_SAMPLE_PATH });
    expect(adapter.files.get(DEFAULT_SAMPLE_PATH)).toBe(SAMPLE_CSV);
  });
});
