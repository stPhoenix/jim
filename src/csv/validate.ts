import { csvRowSchema, type CsvRow } from '@/csv/schema';
import { err, ok, type Result } from '@/csv/result';

export interface CsvRowError {
  readonly row: number;
  readonly field: string;
  readonly reason: string;
}

export interface CsvErrorReport {
  readonly errors: readonly CsvRowError[];
}

export function validateCsvRows(rows: readonly unknown[]): Result<CsvRow[], CsvErrorReport> {
  const normalized: CsvRow[] = [];
  const errors: CsvRowError[] = [];

  rows.forEach((raw, index) => {
    const result = csvRowSchema.safeParse(raw);
    if (result.success) {
      normalized.push(result.data);
      return;
    }
    for (const issue of result.error.issues) {
      const field = issue.path.length > 0 ? String(issue.path[0]) : '(row)';
      errors.push({
        row: index + 1,
        field,
        reason: issue.message,
      });
    }
  });

  if (errors.length > 0) {
    return err({ errors });
  }
  return ok(normalized);
}
