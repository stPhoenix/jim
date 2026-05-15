export class DuplicateCategoryError extends Error {
  readonly code = 'DUPLICATE_CATEGORY' as const;
  constructor(name: string) {
    super(`category already exists: ${name}`);
    this.name = 'DuplicateCategoryError';
  }
}

export class SystemCategoryError extends Error {
  readonly code = 'SYSTEM_CATEGORY' as const;
  constructor(name: string) {
    super(`category is system-reserved: ${name}`);
    this.name = 'SystemCategoryError';
  }
}

export class CategoryInUseError extends Error {
  readonly code = 'CATEGORY_IN_USE' as const;
  constructor(
    name: string,
    readonly usageCount: number,
  ) {
    super(`category in use: ${name} (${usageCount} transactions)`);
    this.name = 'CategoryInUseError';
  }
}

export class InvalidCategoryNameError extends Error {
  readonly code = 'INVALID_CATEGORY_NAME' as const;
  constructor(
    name: string,
    readonly reason: 'empty' | 'too-long',
  ) {
    super(`invalid category name "${name}": ${reason}`);
    this.name = 'InvalidCategoryNameError';
  }
}

export class CategoryNotFoundError extends Error {
  readonly code = 'CATEGORY_NOT_FOUND' as const;
  constructor(name: string) {
    super(`category not found: ${name}`);
    this.name = 'CategoryNotFoundError';
  }
}
