export {
  CategoriesAdapter,
  CATEGORY_NAME_MAX,
  type CategoriesAdapterOptions,
} from '@/categories/categoriesAdapter';
export { CATEGORIES_MIGRATION } from '@/categories/migration';
export {
  DEFAULT_CATEGORY_NAMES,
  UNCATEGORIZED,
  ensureUncategorizedPresent,
  seedCategories,
} from '@/categories/seed';
export {
  CategoryInUseError,
  CategoryNotFoundError,
  DuplicateCategoryError,
  InvalidCategoryNameError,
  SystemCategoryError,
} from '@/categories/errors';
export type { CategoryRow, ListedCategory, RemoveOptions } from '@/categories/types';
