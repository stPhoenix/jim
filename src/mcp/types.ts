export type CsvDelimiter = ',' | ';' | '\t' | '|';

export type CsvEncoding = 'utf-8' | 'utf-16' | 'unknown';

export type ColumnTypeGuess = 'date' | 'number' | 'string' | 'mixed';

export interface ColumnProfile {
  readonly typeGuess: ColumnTypeGuess;
  readonly dateFormatCandidates: readonly string[];
  readonly numericSign: 'positive' | 'negative' | 'mixed' | 'none';
  readonly currencyHints: readonly string[];
  readonly emptyRatio: number;
  readonly distinctSampleValues: readonly string[];
}

export type MappingFieldConfidence = 'high' | 'medium' | 'low' | 'none';

export type MappingReadiness = 'ready' | 'needs-review' | 'incomplete';

export interface SuggestedMappingFields {
  readonly date?: string;
  readonly description?: string;
  readonly amount?: string;
  readonly credit?: string;
  readonly debit?: string;
  readonly currency?: string;
  readonly account?: string;
}

export interface SuggestedMapping {
  readonly csvFields: SuggestedMappingFields;
  readonly dateFormat?: string;
  readonly amountSign?: 'as-is' | 'invert' | 'split-credit-debit';
  readonly splitCredit?: { readonly credit: string; readonly debit: string };
  readonly defaultCurrency?: string;
}

export interface SuggestedDrop {
  readonly columnIndex: number;
  readonly header: string;
  readonly reason: string;
}

export interface CsvProfile {
  readonly csvPath: string;
  readonly headers: readonly string[];
  readonly rowCount: number;
  readonly delimiter: CsvDelimiter;
  readonly encoding: CsvEncoding;
  readonly sampleRows: ReadonlyArray<Record<string, string>>;
  readonly perColumn: Readonly<Record<string, ColumnProfile>>;
  readonly warnings: readonly string[];
  readonly suggestedMapping?: SuggestedMapping;
  readonly suggestedDrops?: ReadonlyArray<SuggestedDrop>;
  readonly mappingConfidence?: Readonly<Record<string, MappingFieldConfidence>>;
  readonly mappingReadiness?: MappingReadiness;
}
