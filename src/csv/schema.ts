import { z } from 'zod';
import { isFuture, parseISO } from 'date-fns';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY_RE = /^[A-Z]{3}$/;
const SIGNED_DECIMAL_RE = /^-?\d+(\.\d{1,2})?$/;
const THOUSANDS_SEP_RE = /[,_ ]/;

const dateField = z
  .string()
  .trim()
  .refine((v) => ISO_DATE_RE.test(v), { message: 'invalid date' })
  .refine(
    (v) => {
      const parsed = parseISO(v);
      return !Number.isNaN(parsed.getTime());
    },
    { message: 'invalid date' },
  )
  .refine((v) => !isFuture(parseISO(v)), { message: 'not in future' });

const amountField = z
  .string()
  .trim()
  .refine((v) => !THOUSANDS_SEP_RE.test(v), { message: 'thousands separator forbidden' })
  .refine((v) => SIGNED_DECIMAL_RE.test(v), { message: 'invalid decimal' })
  .transform((v) => Number(v))
  .refine((n) => n !== 0, { message: 'non-zero' });

const currencyField = z
  .string()
  .trim()
  .refine((v) => CURRENCY_RE.test(v), { message: 'ISO 4217 uppercase' });

const requiredText = (label: string) =>
  z
    .string()
    .trim()
    .refine((v) => v.length > 0, { message: `${label} non-empty` });

const optionalText = z.string().trim().default('');

export const csvRowSchema = z.object({
  date: dateField.describe('ISO yyyy-mm-dd, not in future'),
  amount: amountField.describe('signed decimal up to 2 fractional digits, non-zero'),
  currency: currencyField.describe('ISO 4217 three-letter uppercase'),
  category: requiredText('category').describe('non-empty trimmed string'),
  description: requiredText('description').describe('non-empty trimmed string'),
  account: requiredText('account').describe('non-empty trimmed string'),
  transaction_id: optionalText.describe('optional stable id; trimmed'),
  transfer_id: optionalText.describe('optional pairing key; trimmed'),
});

export type CsvRow = z.infer<typeof csvRowSchema>;

export const CSV_HEADERS = [
  'date',
  'amount',
  'currency',
  'category',
  'description',
  'account',
  'transaction_id',
  'transfer_id',
] as const;

export type CsvHeader = (typeof CSV_HEADERS)[number];
