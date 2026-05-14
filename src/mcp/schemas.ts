import { z } from 'zod';

export const IMPORT_PHASES = [
  'init',
  'inspect',
  'map',
  'classify',
  'dryrun',
  'review',
  'commit',
  'done',
  'error',
] as const;

export type ImportPhase = (typeof IMPORT_PHASES)[number];

export const IMPORT_INSTRUCTIONS_NAMES = [
  'import_overview',
  'import_phase_init',
  'import_phase_inspect',
  'import_phase_map',
  'import_phase_classify',
  'import_phase_verify',
  'import_phase_finish',
  'import_healing',
  'import_errors',
] as const;

export type ImportInstructionsName = (typeof IMPORT_INSTRUCTIONS_NAMES)[number];

export type InstructionsName = ImportInstructionsName;

export const INSTRUCTIONS_NAMES: ReadonlyArray<InstructionsName> = IMPORT_INSTRUCTIONS_NAMES;

export const InstructionsNameSchema = z.enum(IMPORT_INSTRUCTIONS_NAMES);

export const PHASE_TO_INSTRUCTIONS_SLICE: Record<ImportPhase, InstructionsName> = {
  init: 'import_phase_init',
  inspect: 'import_phase_inspect',
  map: 'import_phase_map',
  classify: 'import_phase_classify',
  dryrun: 'import_phase_verify',
  review: 'import_phase_verify',
  commit: 'import_phase_finish',
  done: 'import_phase_finish',
  error: 'import_healing',
};

export const ImportClassifyCursorSchema = z
  .object({
    row: z.number().int().nonnegative(),
    total: z.number().int().nonnegative(),
  })
  .describe('Resumable cursor for the classify phase: how many rows have been written so far.');

export const AmountSignSchema = z.enum(['as-is', 'invert', 'split-credit-debit']);
export type AmountSign = z.infer<typeof AmountSignSchema>;

export const ImportMappingCsvFieldsSchema = z.object({
  date: z.string().min(1),
  description: z.string().min(1),
  amount: z.string().optional(),
  credit: z.string().optional(),
  debit: z.string().optional(),
  currency: z.string().optional(),
  account: z.string().optional(),
  category: z.string().optional(),
  transaction_id: z.string().optional(),
  transfer_id: z.string().optional(),
});

export type ImportMappingCsvFields = z.infer<typeof ImportMappingCsvFieldsSchema>;

export const ImportMappingSchema = z
  .object({
    csvFields: ImportMappingCsvFieldsSchema,
    dateFormat: z.string().min(1),
    amountSign: AmountSignSchema,
    splitCredit: z
      .object({
        credit: z.string().min(1),
        debit: z.string().min(1),
      })
      .optional(),
    defaultAccount: z.string().optional(),
    defaultCurrency: z
      .string()
      .regex(/^[A-Z]{3}$/i, 'currency must be ISO 4217 three-letter code')
      .optional(),
    skipRows: z.number().int().nonnegative().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.amountSign === 'split-credit-debit') {
      if (!data.splitCredit) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'splitCredit is required when amountSign === "split-credit-debit"',
          path: ['splitCredit'],
        });
      }
    } else if (data.amountSign === 'as-is' || data.amountSign === 'invert') {
      if (data.csvFields.amount === undefined || data.csvFields.amount === '') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'csvFields.amount is required when amountSign is "as-is" or "invert"',
          path: ['csvFields', 'amount'],
        });
      }
    }
  });

export type ImportMapping = z.infer<typeof ImportMappingSchema>;

export const ClassificationSchema = z.object({
  rowIndex: z.number().int().nonnegative(),
  category: z.string().min(1),
  confidence: z.number().min(0).max(1).optional(),
});

export type Classification = z.infer<typeof ClassificationSchema>;

export const ImportStateSchema = z.object({
  jimApiVersion: z.string().min(1),
  slug: z.string().min(1),
  csvPath: z.string().min(1),
  workdir: z.string().min(1),
  phase: z.enum(IMPORT_PHASES),
  classifyCursor: ImportClassifyCursorSchema.optional(),
  lastError: z.string().optional(),
  startedAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export type ImportState = z.infer<typeof ImportStateSchema>;
