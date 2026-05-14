import { formatLine } from '@/logging/format';
import { redact } from '@/logging/redact';
import {
  ALWAYS_REDACT_KEYS,
  DEFAULT_REDACT_KEYS,
  LEVEL_RANK,
  type LogLevel,
  type LogPayload,
  type LogSink,
} from '@/logging/types';

export interface LoggerOptions {
  readonly sink: LogSink;
  readonly minLevel?: LogLevel;
  readonly redactKeys?: readonly string[];
  readonly alwaysRedactKeys?: readonly string[];
  readonly clock?: () => Date;
  readonly onSinkError?: (error: unknown) => void;
}

export class Logger {
  private readonly sink: LogSink;
  private readonly minLevel: LogLevel;
  private readonly redactKeys: readonly string[];
  private readonly alwaysRedactKeys: readonly string[];
  private readonly clock: () => Date;
  private readonly onSinkError: (error: unknown) => void;

  constructor(options: LoggerOptions) {
    this.sink = options.sink;
    this.minLevel = options.minLevel ?? 'info';
    this.redactKeys = options.redactKeys ?? DEFAULT_REDACT_KEYS;
    this.alwaysRedactKeys = options.alwaysRedactKeys ?? ALWAYS_REDACT_KEYS;
    this.clock = options.clock ?? (() => new Date());
    this.onSinkError = options.onSinkError ?? (() => undefined);
  }

  debug(event: string, payload?: LogPayload): void {
    this.emit('debug', event, payload);
  }

  info(event: string, payload?: LogPayload): void {
    this.emit('info', event, payload);
  }

  warn(event: string, payload?: LogPayload): void {
    this.emit('warn', event, payload);
  }

  error(event: string, payload?: LogPayload): void {
    this.emit('error', event, payload);
  }

  private emit(level: LogLevel, event: string, payload?: LogPayload): void {
    if (LEVEL_RANK[level] < LEVEL_RANK[this.minLevel]) return;
    const alwaysSafe = redact(payload, this.alwaysRedactKeys);
    const safe = level === 'debug' ? alwaysSafe : redact(alwaysSafe, this.redactKeys);
    const line = formatLine({ timestamp: this.clock(), level, event, payload: safe });
    this.sink.write(line).catch((error) => this.onSinkError(error));
  }
}
