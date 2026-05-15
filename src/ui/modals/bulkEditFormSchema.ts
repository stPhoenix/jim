import { z } from 'zod';

export const bulkEditFormSchema = z
  .object({
    category: z.string().trim().min(1, 'category required').optional(),
    account_id: z.string().min(1, 'account required').optional(),
    target_type: z.enum(['income', 'expense']).optional(),
  })
  .refine(
    (values) =>
      values.category !== undefined ||
      values.account_id !== undefined ||
      values.target_type !== undefined,
    { message: 'at least one field must be set' },
  );

export type BulkEditFormValues = z.infer<typeof bulkEditFormSchema>;

export type BulkEditConflictResolution = 'unlink-and-apply' | 'skip';

export interface BulkEditConflictResolutions {
  readonly accountConflictResolution?: BulkEditConflictResolution;
  readonly typeConflictResolution?: BulkEditConflictResolution;
}
