import Papa from 'papaparse';

export interface ParsedCsv {
  readonly rows: unknown[];
  readonly errors: readonly Papa.ParseError[];
}

const STREAM_THRESHOLD = 50_000;

export function parseCsv(text: string): ParsedCsv {
  if (text.length > STREAM_THRESHOLD * 80) {
    return parseStreaming(text);
  }
  const result = Papa.parse(text, { header: true, skipEmptyLines: 'greedy' });
  return { rows: result.data as unknown[], errors: result.errors };
}

function parseStreaming(text: string): ParsedCsv {
  const rows: unknown[] = [];
  const errors: Papa.ParseError[] = [];
  Papa.parse(text, {
    header: true,
    skipEmptyLines: 'greedy',
    step: (chunk) => {
      rows.push(chunk.data as unknown);
      if (chunk.errors.length > 0) errors.push(...chunk.errors);
    },
  });
  return { rows, errors };
}
