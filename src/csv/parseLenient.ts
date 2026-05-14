import Papa, { type ParseError } from 'papaparse';

export type LenientDelimiter = ',' | ';' | '\t' | '|';

export interface LenientParseSuccess {
  readonly ok: true;
  readonly headers: string[];
  readonly rows: Array<Record<string, string>>;
  readonly delimiter: LenientDelimiter;
  readonly warnings: string[];
}

export interface LenientParseFailureDetails {
  readonly headerCount: number;
  readonly mismatchRowIndex: number;
  readonly mismatchRow?: readonly string[];
  readonly papaCode?: string;
  readonly papaType?: string;
  readonly papaRow?: number;
}

export interface LenientParseFailure {
  readonly ok: false;
  readonly hint: string;
  readonly details: LenientParseFailureDetails;
}

export type LenientParseResult = LenientParseSuccess | LenientParseFailure;

export interface LenientParseOptions {
  readonly delimiter?: LenientDelimiter;
}

const KNOWN_DELIMITERS: ReadonlySet<string> = new Set([',', ';', '\t', '|']);

export function parseCsvLenient(text: string, opts: LenientParseOptions = {}): LenientParseResult {
  const rawCfg: Papa.ParseConfig<string[]> = {
    header: false,
    skipEmptyLines: 'greedy',
  };
  if (opts.delimiter !== undefined) rawCfg.delimiter = opts.delimiter;
  const raw = Papa.parse<string[]>(text, rawCfg);
  const structuralError = pickStructuralError(raw.errors);
  if (structuralError) return failure(structuralError, -1, undefined, 0);

  const rawRows: string[][] = (raw.data ?? []).filter((r): r is string[] => Array.isArray(r));
  if (rawRows.length === 0) {
    return {
      ok: false,
      hint: 'csv has no parseable rows',
      details: { headerCount: 0, mismatchRowIndex: -1 },
    };
  }
  const headerRow = rawRows[0]!;
  const headerCount = headerRow.length;
  const dataRows = rawRows.slice(1);

  const detected = (raw.meta.delimiter ?? ',') as string;
  const delimiter = KNOWN_DELIMITERS.has(detected) ? (detected as LenientDelimiter) : ',';

  const normalised = normaliseDataRows(dataRows, headerCount);
  if (!normalised.ok) return normalised.failure;
  const { rows: normalisedRows, absorbedRowCount, absorbedFieldsPerRow } = normalised;

  if (hasDuplicate(headerRow)) {
    return {
      ok: false,
      hint: `duplicate header name(s): ${duplicates(headerRow).join(', ')}`,
      details: { headerCount, mismatchRowIndex: -1 },
    };
  }

  const rows: Array<Record<string, string>> = normalisedRows.map((cells) => {
    const out: Record<string, string> = {};
    for (let i = 0; i < headerRow.length; i++) {
      out[headerRow[i]!] = cells[i] ?? '';
    }
    return out;
  });

  const warnings: string[] = [];
  if (absorbedRowCount > 0) {
    const fieldWord = absorbedFieldsPerRow === 1 ? 'field' : 'fields';
    const rowWord = absorbedRowCount === 1 ? 'row' : 'rows';
    warnings.push(
      `absorbed ${absorbedFieldsPerRow} trailing empty ${fieldWord} on ${absorbedRowCount} ${rowWord}`,
    );
  }

  return {
    ok: true,
    headers: [...headerRow],
    rows,
    delimiter,
    warnings,
  };
}

type NormaliseResult =
  | { ok: true; rows: string[][]; absorbedRowCount: number; absorbedFieldsPerRow: number }
  | { ok: false; failure: LenientParseFailure };

function normaliseDataRows(dataRows: readonly string[][], headerCount: number): NormaliseResult {
  let absorbedRowCount = 0;
  let absorbedFieldsPerRow = 0;
  const rows: string[][] = [];
  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i]!;
    if (row.length === headerCount) {
      rows.push(row);
      continue;
    }
    if (row.length > headerCount) {
      const extras = row.slice(headerCount);
      if (extras.every((cell) => cell === '')) {
        absorbedRowCount++;
        absorbedFieldsPerRow = Math.max(absorbedFieldsPerRow, extras.length);
        rows.push(row.slice(0, headerCount));
        continue;
      }
      return { ok: false, failure: mismatchFailure(i, row, headerCount, 'TooManyFields') };
    }
    return { ok: false, failure: mismatchFailure(i, row, headerCount, 'TooFewFields') };
  }
  return { ok: true, rows, absorbedRowCount, absorbedFieldsPerRow };
}

function mismatchFailure(
  rowIndex: number,
  row: readonly string[],
  headerCount: number,
  code: 'TooManyFields' | 'TooFewFields',
): LenientParseFailure {
  return failure(
    {
      message: `row ${rowIndex} has ${row.length} fields; header has ${headerCount}`,
      type: 'FieldMismatch',
      code,
      row: rowIndex,
    },
    rowIndex,
    row,
    headerCount,
  );
}

function pickStructuralError(errors: readonly ParseError[]): ParseError | null {
  for (const err of errors) {
    if (err.type === 'FieldMismatch') continue;
    return err;
  }
  return null;
}

function failure(
  papa: { message: string; type?: string; code?: string; row?: number },
  rowIndex: number,
  row: readonly string[] | undefined,
  headerCount: number,
): LenientParseFailure {
  return {
    ok: false,
    hint: papa.message,
    details: {
      headerCount,
      mismatchRowIndex: rowIndex,
      ...(row !== undefined ? { mismatchRow: row } : {}),
      ...(papa.code !== undefined ? { papaCode: papa.code } : {}),
      ...(papa.type !== undefined ? { papaType: papa.type } : {}),
      ...(papa.row !== undefined ? { papaRow: papa.row } : {}),
    },
  };
}

function hasDuplicate(values: readonly string[]): boolean {
  const seen = new Set<string>();
  for (const v of values) {
    if (seen.has(v)) return true;
    seen.add(v);
  }
  return false;
}

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const v of values) {
    if (seen.has(v)) dup.add(v);
    else seen.add(v);
  }
  return [...dup];
}
