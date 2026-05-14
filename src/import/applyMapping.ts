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
  let dateRaw = (raw[fields.date] ?? '').trim();
  const descriptionRaw = (raw[fields.description] ?? '').trim();
  let amountRaw = '';
  if (mapping.amountSign === 'split-credit-debit' && mapping.splitCredit) {
    const credit = (raw[mapping.splitCredit.credit] ?? '').trim();
    const debit = (raw[mapping.splitCredit.debit] ?? '').trim();
    if (credit.length > 0) amountRaw = credit;
    else if (debit.length > 0) amountRaw = `-${debit.replace(/^-/, '')}`;
  } else {
    const ax = (raw[fields.amount ?? ''] ?? '').trim();
    if (mapping.amountSign === 'invert' && ax.length > 0) {
      amountRaw = ax.startsWith('-') ? ax.slice(1) : `-${ax}`;
    } else {
      amountRaw = ax;
    }
  }
  const currencyRaw =
    fields.currency !== undefined && fields.currency.length > 0
      ? (raw[fields.currency] ?? '').trim()
      : (mapping.defaultCurrency ?? '').toUpperCase();
  const accountRaw =
    fields.account !== undefined && fields.account.length > 0
      ? (raw[fields.account] ?? '').trim()
      : (mapping.defaultAccount ?? '').trim();
  let categoryRaw =
    fields.category !== undefined && fields.category.length > 0
      ? (raw[fields.category] ?? '').trim()
      : '';
  const cls = classifications.get(rowIndex);
  if (cls) categoryRaw = cls.category;

  if (dateRaw.length > 0 && mapping.dateFormat !== 'yyyy-MM-dd') {
    try {
      const parsed = parseDate(dateRaw, mapping.dateFormat, new Date(2000, 0, 1));
      if (!Number.isNaN(parsed.getTime())) {
        dateRaw = formatDate(parsed, 'yyyy-MM-dd');
      }
    } catch {
      return {
        rowIndex,
        mapped: null,
        mapError: {
          field: 'date',
          reason: `cannot parse "${dateRaw}" with format ${mapping.dateFormat}`,
        },
      };
    }
  }

  return {
    rowIndex,
    mapped: {
      date: dateRaw,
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
