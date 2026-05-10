export interface Account {
  readonly id: string;
  readonly name: string;
  readonly color: string | null;
  readonly primary_currency: string;
  readonly archived_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface CreateAccountInput {
  readonly name: string;
  readonly primary_currency: string;
  readonly color?: string | null;
}

export interface ListAccountsOptions {
  readonly includeArchived?: boolean;
}
