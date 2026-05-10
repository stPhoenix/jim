export interface OpeningBalance {
  readonly id: string;
  readonly account_id: string;
  readonly date: string;
  readonly amount: number;
  readonly currency: string;
  readonly note: string | null;
}

export interface OpeningBalanceInput {
  readonly date: string;
  readonly amount: number;
  readonly currency: string;
  readonly note?: string | null;
}

export type OpeningBalancePatch = Partial<OpeningBalanceInput>;
