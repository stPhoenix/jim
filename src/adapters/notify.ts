import { Notice } from 'obsidian';
import type { Logger } from '@/logging/logger';

export type NoticeKind = 'info' | 'warn' | 'error';

export interface NotifyOptions {
  readonly logger: Logger;
  readonly timeoutMs?: number;
  readonly event?: string;
}

export function notify(message: string, kind: NoticeKind, options: NotifyOptions): void {
  new Notice(message, options.timeoutMs);
  const event = options.event ?? 'notice';
  const payload = { kind, message };
  switch (kind) {
    case 'error':
      options.logger.error(event, payload);
      return;
    case 'warn':
      options.logger.warn(event, payload);
      return;
    case 'info':
      options.logger.info(event, payload);
      return;
  }
}
