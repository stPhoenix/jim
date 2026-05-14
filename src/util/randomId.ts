type Crypto = {
  readonly randomUUID?: () => string;
  readonly getRandomValues?: (out: Uint8Array) => Uint8Array;
};

function getCrypto(): Crypto | undefined {
  return (globalThis as { crypto?: Crypto }).crypto;
}

export function randomId(prefix: string): string {
  const c = getCrypto();
  if (c?.randomUUID) return `${prefix}-${c.randomUUID()}`;
  if (!c?.getRandomValues) throw new Error('Secure RNG unavailable');
  const bytes = new Uint8Array(12);
  c.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}-${hex}`;
}
