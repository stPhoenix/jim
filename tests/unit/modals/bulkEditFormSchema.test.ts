import { describe, expect, it } from 'vitest';
import { bulkEditFormSchema } from '@/ui/modals/bulkEditFormSchema';

describe('bulkEditFormSchema', () => {
  it('accepts category-only', () => {
    const r = bulkEditFormSchema.safeParse({ category: 'Groceries' });
    expect(r.success).toBe(true);
  });

  it('accepts account-only', () => {
    const r = bulkEditFormSchema.safeParse({ account_id: 'acct-1' });
    expect(r.success).toBe(true);
  });

  it('accepts target_type income', () => {
    const r = bulkEditFormSchema.safeParse({ target_type: 'income' });
    expect(r.success).toBe(true);
  });

  it('accepts target_type expense', () => {
    const r = bulkEditFormSchema.safeParse({ target_type: 'expense' });
    expect(r.success).toBe(true);
  });

  it('rejects empty patch', () => {
    const r = bulkEditFormSchema.safeParse({});
    expect(r.success).toBe(false);
  });

  it('rejects invalid target_type', () => {
    const r = bulkEditFormSchema.safeParse({ target_type: 'transfer' });
    expect(r.success).toBe(false);
  });

  it('rejects empty category string', () => {
    const r = bulkEditFormSchema.safeParse({ category: '' });
    expect(r.success).toBe(false);
  });

  it('accepts combined fields', () => {
    const r = bulkEditFormSchema.safeParse({
      category: 'X',
      account_id: 'acct-1',
      target_type: 'expense',
    });
    expect(r.success).toBe(true);
  });
});
