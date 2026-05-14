import { format as formatDate, parse as parseDate } from 'date-fns';
import type { Classification, ImportMapping } from '@/mcp/schemas';

export interface RemappedRow {
  readonly rowIndex: number;
  readonly mapped: Record<string, string> | null;
  readonly mapError: { field: string; reason: string } | null;
}

export function applyMapping(
  raw: Record<string, string>,
  mapping: ImportMapping,
  rowIndex: number,
  classifications: ReadonlyMap<number, Classification>,
): RemappedRow {
  const fields = mapping.csvFields;
  const descriptionRaw = (raw[fields.description] ?? '').trim();
  const amountRaw = extractAmount(raw, mapping);
  const currencyRaw = resolveOptionalField(
    raw,
    fields.currency,
    (mapping.defaultCurrency ?? '').toUpperCase(),
  );
  const accountRaw = resolveOptionalField(
    raw,
    fields.account,
    (mapping.defaultAccount ?? '').trim(),
  );
  const cls = classifications.get(rowIndex);
  const categoryRaw = cls ? cls.category : resolveOptionalField(raw, fields.category, '');

  const date = reformatDate((raw[fields.date] ?? '').trim(), mapping.dateFormat);
  if (!date.ok) {
    return { rowIndex, mapped: null, mapError: date.error };
  }

  return {
    rowIndex,
    mapped: {
      date: date.value,
      amount: amountRaw,
      currency: currencyRaw,
      category: categoryRaw,
      description: descriptionRaw,
      account: accountRaw,
      transaction_id: (raw[fields.transaction_id ?? ''] ?? '').trim(),
      transfer_id: (raw[fields.transfer_id ?? ''] ?? '').trim(),
    },
    mapError: null,
  };
}

export function extractAmount(raw: Record<string, string>, mapping: ImportMapping): string {
  if (mapping.amountSign === 'split-credit-debit' && mapping.splitCredit) {
    const credit = (raw[mapping.splitCredit.credit] ?? '').trim();
    if (credit.length > 0) return credit;
    const debit = (raw[mapping.splitCredit.debit] ?? '').trim();
    if (debit.length > 0) return `-${debit.replace(/^-/, '')}`;
    return '';
  }
  const ax = (raw[mapping.csvFields.amount ?? ''] ?? '').trim();
  if (mapping.amountSign === 'invert' && ax.length > 0) {
    return ax.startsWith('-') ? ax.slice(1) : `-${ax}`;
  }
  return ax;
}

export function resolveOptionalField(
  raw: Record<string, string>,
  fieldName: string | undefined,
  fallback: string,
): string {
  if (fieldName !== undefined && fieldName.length > 0) {
    return (raw[fieldName] ?? '').trim();
  }
  return fallback;
}

export type DateReformatResult =
  | { ok: true; value: string }
  | { ok: false; error: { field: 'date'; reason: string } };

export function reformatDate(dateRaw: string, format: string): DateReformatResult {
  if (dateRaw.length === 0 || format === 'yyyy-MM-dd') {
    return { ok: true, value: dateRaw };
  }
  try {
    const parsed = parseDate(dateRaw, format, new Date(2000, 0, 1));
    if (!Number.isNaN(parsed.getTime())) {
      return { ok: true, value: formatDate(parsed, 'yyyy-MM-dd') };
    }
    return { ok: true, value: dateRaw };
  } catch {
    return {
      ok: false,
      error: { field: 'date', reason: `cannot parse "${dateRaw}" with format ${format}` },
    };
  }
}
