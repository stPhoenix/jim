import { Notice } from 'obsidian';
import type { Logger } from '@/logging/logger';
import { useNotificationsStore, type NotificationTone } from '@/state/notificationsStore';

export type NoticeKind = NotificationTone;

export interface NotifyOptions {
  readonly logger: Logger;
  readonly timeoutMs?: number;
  readonly event?: string;
}

export interface NotificationHandle {
  readonly id: string;
  finish(kind: NoticeKind, message: string, options?: { timeoutMs?: number }): void;
}

export function notify(message: string, kind: NoticeKind, options: NotifyOptions): void {
  new Notice(message, options.timeoutMs);
  const event = options.event ?? 'notice';
  useNotificationsStore.getState().push({ tone: kind, message, event, running: false });
  logEvent(message, kind, event, options.logger);
}

export function notifyStart(message: string, options: NotifyOptions): NotificationHandle {
  const event = options.event ?? 'notice';
  const id = useNotificationsStore.getState().push({
    tone: 'info',
    message,
    event,
    running: true,
  });
  options.logger.info(event, { kind: 'info', message, phase: 'start' });
  let finished = false;
  return {
    id,
    finish(kind, finishMessage, finishOptions) {
      if (finished) return;
      finished = true;
      new Notice(finishMessage, finishOptions?.timeoutMs);
      useNotificationsStore.getState().markDone(id, { tone: kind, message: finishMessage });
      logEvent(finishMessage, kind, event, options.logger);
    },
  };
}

function logEvent(message: string, kind: NoticeKind, event: string, logger: Logger): void {
  const payload = { kind, message };
  switch (kind) {
    case 'error':
      logger.error(event, payload);
      return;
    case 'warn':
      logger.warn(event, payload);
      return;
    case 'success':
    case 'info':
      logger.info(event, payload);
      return;
  }
}
