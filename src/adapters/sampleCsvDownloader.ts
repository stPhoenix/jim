import type { Logger } from '@/logging/logger';

export interface TextFileAdapter {
  exists(path: string): Promise<boolean>;
  mkdir(path: string): Promise<void>;
  write(path: string, data: string): Promise<void>;
}

export type OverwriteDecision = (path: string) => Promise<boolean>;

export type DownloadOutcome =
  | { readonly status: 'written'; readonly path: string }
  | { readonly status: 'aborted'; readonly path: string };

export interface DownloadSampleOptions {
  readonly adapter: TextFileAdapter;
  readonly content: string;
  readonly path: string;
  readonly logger: Logger;
  readonly confirmOverwrite: OverwriteDecision;
}

export async function downloadSampleCsv(options: DownloadSampleOptions): Promise<DownloadOutcome> {
  const { adapter, content, path, logger, confirmOverwrite } = options;
  const exists = await adapter.exists(path);
  if (exists) {
    const allow = await confirmOverwrite(path);
    if (!allow) {
      logger.info('sample.aborted', { path });
      return { status: 'aborted', path };
    }
  }
  const lastSlash = path.lastIndexOf('/');
  if (lastSlash > 0) {
    const dir = path.slice(0, lastSlash);
    if (!(await adapter.exists(dir))) {
      await adapter.mkdir(dir);
    }
  }
  await adapter.write(path, content);
  logger.info('sample.written', { path, bytes: content.length });
  return { status: 'written', path };
}
