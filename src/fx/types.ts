export interface FxRate {
  readonly rate: number;
  readonly fetchedAt: string;
  readonly date: string;
  readonly base: string;
  readonly quote: string;
}

export interface FetchRateOptions {
  readonly base: string;
  readonly quote: string;
  readonly date: string;
  readonly signal?: AbortSignal;
}

export interface FetchRangeOptions {
  readonly base: string;
  readonly quotes: readonly string[];
  readonly start: string;
  readonly end: string;
  readonly signal?: AbortSignal;
}

export interface RangeRates {
  readonly base: string;
  readonly start: string;
  readonly end: string;
  readonly rates: ReadonlyMap<string, ReadonlyMap<string, number>>;
  readonly fetchedAt: string;
}

export interface FxProvider {
  fetchRate(options: FetchRateOptions): Promise<FxRate>;
  fetchRangeRates(options: FetchRangeOptions): Promise<RangeRates>;
}

export type FxFetchErrorKind = 'http' | 'parse' | 'network' | 'timeout';

export class FxFetchError extends Error {
  constructor(
    public readonly kind: FxFetchErrorKind,
    message: string,
    public readonly status?: number,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'FxFetchError';
  }
}
