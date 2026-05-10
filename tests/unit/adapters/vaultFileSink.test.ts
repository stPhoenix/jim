import { beforeEach, describe, expect, it } from 'vitest';
import { VaultFileSink, type FileAdapterLike } from '@/adapters/vaultFileSink';

class MemoryAdapter implements FileAdapterLike {
  readonly files = new Map<string, string>();
  readonly dirs = new Set<string>();

  async exists(path: string): Promise<boolean> {
    return this.files.has(path) || this.dirs.has(path);
  }

  async mkdir(path: string): Promise<void> {
    this.dirs.add(path);
  }

  async read(path: string): Promise<string> {
    const content = this.files.get(path);
    if (content === undefined) throw new Error(`ENOENT ${path}`);
    return content;
  }

  async write(path: string, data: string): Promise<void> {
    this.files.set(path, data);
  }

  async append(path: string, data: string): Promise<void> {
    this.files.set(path, (this.files.get(path) ?? '') + data);
  }

  async remove(path: string): Promise<void> {
    this.files.delete(path);
  }

  async rename(from: string, to: string): Promise<void> {
    const data = this.files.get(from);
    if (data === undefined) throw new Error(`ENOENT ${from}`);
    this.files.delete(from);
    this.files.set(to, data);
  }

  async stat(path: string): Promise<{ size: number } | null> {
    const content = this.files.get(path);
    if (content === undefined) return null;
    return { size: content.length };
  }
}

describe('VaultFileSink', () => {
  let adapter: MemoryAdapter;
  let sink: VaultFileSink;

  beforeEach(() => {
    adapter = new MemoryAdapter();
    sink = new VaultFileSink({ adapter, dir: '.jim/logs' });
  });

  it('creates the log directory and writes lines to jim.log', async () => {
    await sink.write('first line\n');
    await sink.write('second line\n');

    expect(adapter.dirs.has('.jim/logs')).toBe(true);
    expect(adapter.files.get('.jim/logs/jim.log')).toBe('first line\nsecond line\n');
  });

  it('serializes concurrent writes in submission order', async () => {
    const a = sink.write('A\n');
    const b = sink.write('B\n');
    const c = sink.write('C\n');
    await Promise.all([a, b, c]);

    expect(adapter.files.get('.jim/logs/jim.log')).toBe('A\nB\nC\n');
  });

  it('rotates jim.log → .1 → ... → .5 once size would exceed maxBytes', async () => {
    const small = new VaultFileSink({
      adapter,
      dir: '.jim/logs',
      maxBytes: 10,
      maxArchives: 5,
    });

    await small.write('aaaaa\n');
    await small.write('bbbbb\n');

    expect(adapter.files.get('.jim/logs/jim.log.1')).toBe('aaaaa\n');
    expect(adapter.files.get('.jim/logs/jim.log')).toBe('bbbbb\n');
  });

  it('shifts archives across multiple rotations and drops .5', async () => {
    const small = new VaultFileSink({
      adapter,
      dir: '.jim/logs',
      maxBytes: 1,
      maxArchives: 5,
    });

    await small.write('1\n');
    await small.write('2\n');
    await small.write('3\n');
    await small.write('4\n');
    await small.write('5\n');
    await small.write('6\n');
    await small.write('7\n');

    expect(adapter.files.get('.jim/logs/jim.log')).toBe('7\n');
    expect(adapter.files.get('.jim/logs/jim.log.1')).toBe('6\n');
    expect(adapter.files.get('.jim/logs/jim.log.2')).toBe('5\n');
    expect(adapter.files.get('.jim/logs/jim.log.3')).toBe('4\n');
    expect(adapter.files.get('.jim/logs/jim.log.4')).toBe('3\n');
    expect(adapter.files.get('.jim/logs/jim.log.5')).toBe('2\n');
    expect(adapter.files.has('.jim/logs/jim.log.6')).toBe(false);
  });
});
