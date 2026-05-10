import type { LogPayload } from '@/logging/types';

export function redact(
  payload: LogPayload | undefined,
  keys: readonly string[],
): LogPayload | undefined {
  if (!payload) return payload;
  const blocked = new Set(keys);
  const out: Record<string, unknown> = {};
  let touched = false;
  for (const key of Object.keys(payload)) {
    if (blocked.has(key)) {
      touched = true;
      continue;
    }
    out[key] = payload[key];
  }
  return touched ? out : payload;
}
