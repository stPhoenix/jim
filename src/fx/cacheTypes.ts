export interface CachedRate {
  readonly date: string;
  readonly base: string;
  readonly quote: string;
  readonly rate: number;
  readonly fetched_at: string;
}

export interface RateKey {
  readonly date: string;
  readonly base: string;
  readonly quote: string;
}

export interface CachedRateLookup {
  readonly rate: number;
  readonly fetchedAt: string;
}
