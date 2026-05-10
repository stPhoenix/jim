import { z } from 'zod';
import { isFuture, parseISO } from 'date-fns';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;

export const txnFormSchema = z.object({
  date: z
    .string()
    .trim()
    .refine((v) => ISO_DATE.test(v), { message: 'date must be yyyy-mm-dd' })
    .refine((v) => !isFuture(parseISO(v)), { message: 'date cannot be in the future' }),
  original_amount: z
    .number({ invalid_type_error: 'amount must be a number' })
    .refine((n) => n !== 0, { message: 'amount cannot be zero' })
    .refine((n) => Math.round(n * 100) === n * 100, {
      message: 'amount must have at most 2 decimals',
    }),
  original_currency: z
    .string()
    .trim()
    .refine((v) => CURRENCY.test(v), { message: 'currency must be ISO 4217' }),
  category: z.string().trim().min(1, 'category required'),
  description: z.string().trim().min(1, 'description required'),
  account_id: z.string().min(1, 'account required'),
  transaction_id: z.string().trim().default(''),
  transfer_id: z.string().trim().default(''),
});

export type TxnFormValues = z.infer<typeof txnFormSchema>;
