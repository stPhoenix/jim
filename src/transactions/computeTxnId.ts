interface DedupKey {
  readonly date: string;
  readonly original_amount: number;
  readonly original_currency: string;
  readonly description: string;
  readonly account_id: string;
}

const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const MASK_64 = 0xffffffffffffffffn;

export function computeTxnId(row: DedupKey): string {
  const canonical = [
    row.date,
    row.original_amount.toFixed(2),
    row.original_currency,
    row.description.trim(),
    row.account_id,
  ].join('|');
  return fnv1a64(canonical);
}

function fnv1a64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let h = FNV_OFFSET;
  for (let i = 0; i < bytes.length; i++) {
    h ^= BigInt(bytes[i]!);
    h = (h * FNV_PRIME) & MASK_64;
  }
  return h.toString(16).padStart(16, '0');
}
