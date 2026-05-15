export interface CategoryRow {
  readonly name: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly is_system: 0 | 1;
}

export interface ListedCategory {
  readonly name: string;
  readonly is_system: boolean;
  readonly usageCount: number;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface RemoveOptions {
  readonly reassignToUncategorized: boolean;
}
