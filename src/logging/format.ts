import type { LogEntry } from '@/logging/types';

export function formatLine(entry: LogEntry): string {
  const ts = entry.timestamp.toISOString();
  const payload =
    entry.payload && Object.keys(entry.payload).length > 0
      ? ' ' + safeStringify(entry.payload)
      : '';
  return `${ts} [${entry.level}] ${entry.event}${payload}\n`;
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return '"[unserializable]"';
  }
}
