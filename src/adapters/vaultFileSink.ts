import type { LogSink } from '@/logging/types';

export interface FileAdapterListing {
  readonly files: readonly string[];
  readonly folders: readonly string[];
}

export interface FileAdapterLike {
  exists(path: string): Promise<boolean>;
  mkdir(path: string): Promise<void>;
  read(path: string): Promise<string>;
  write(path: string, data: string): Promise<void>;
  append(path: string, data: string): Promise<void>;
  remove(path: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  stat(path: string): Promise<{ size: number } | null>;
  list?(path: string): Promise<FileAdapterListing>;
  rmdir?(path: string, recursive: boolean): Promise<void>;
  readBinary?(path: string): Promise<ArrayBuffer>;
  writeBinary?(path: string, data: ArrayBuffer): Promise<void>;
}

export interface VaultFileSinkOptions {
  readonly adapter: FileAdapterLike;
  readonly dir: string;
  readonly fileName?: string;
  readonly maxBytes?: number;
  readonly maxArchives?: number;
}

export class VaultFileSink implements LogSink {
  private readonly adapter: FileAdapterLike;
  private readonly dir: string;
  private readonly fileName: string;
  private readonly maxBytes: number;
  private readonly maxArchives: number;
  private chain: Promise<void> = Promise.resolve();
  private dirReady = false;

  constructor(options: VaultFileSinkOptions) {
    this.adapter = options.adapter;
    this.dir = options.dir.replace(/\/+$/, ''); // NOSONAR — anchored single quantifier, O(n)
    this.fileName = options.fileName ?? 'jim.log';
    this.maxBytes = options.maxBytes ?? 1_000_000;
    this.maxArchives = options.maxArchives ?? 5;
  }

  write(line: string): Promise<void> {
    const next = this.chain.then(() => this.append(line));
    this.chain = next.catch(() => undefined);
    return next;
  }

  private async append(line: string): Promise<void> {
    await this.ensureDir();
    const path = this.activePath();
    const exists = await this.adapter.exists(path);
    if (exists) {
      const stat = await this.adapter.stat(path);
      const currentSize = stat?.size ?? 0;
      if (currentSize + line.length > this.maxBytes) {
        await this.rotate();
        await this.adapter.write(path, line);
        return;
      }
      await this.adapter.append(path, line);
      return;
    }
    await this.adapter.write(path, line);
  }

  private activePath(): string {
    return `${this.dir}/${this.fileName}`;
  }

  private archivePath(n: number): string {
    return `${this.dir}/${this.fileName}.${n}`;
  }

  private async ensureDir(): Promise<void> {
    if (this.dirReady) return;
    if (!(await this.adapter.exists(this.dir))) {
      await this.adapter.mkdir(this.dir);
    }
    this.dirReady = true;
  }

  private async rotate(): Promise<void> {
    const oldest = this.archivePath(this.maxArchives);
    if (await this.adapter.exists(oldest)) {
      await this.adapter.remove(oldest);
    }
    for (let i = this.maxArchives - 1; i >= 1; i--) {
      const src = this.archivePath(i);
      const dst = this.archivePath(i + 1);
      if (await this.adapter.exists(src)) {
        await this.adapter.rename(src, dst);
      }
    }
    const active = this.activePath();
    if (await this.adapter.exists(active)) {
      await this.adapter.rename(active, this.archivePath(1));
    }
  }
}
