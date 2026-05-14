export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export const LEVEL_RANK: Readonly<Record<LogLevel, number>> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

export type LogPayload = Readonly<Record<string, unknown>>;

export interface LogSink {
  write(line: string): Promise<void>;
}

export interface LogEntry {
  readonly timestamp: Date;
  readonly level: LogLevel;
  readonly event: string;
  readonly payload: LogPayload | undefined;
}

export const DEFAULT_REDACT_KEYS = [
  'description',
  'original_amount',
  'account',
  'category',
] as const;

export type RedactKey = (typeof DEFAULT_REDACT_KEYS)[number];

export const ALWAYS_REDACT_KEYS = ['token', 'authorization', 'auth'] as const;

export type AlwaysRedactKey = (typeof ALWAYS_REDACT_KEYS)[number];
