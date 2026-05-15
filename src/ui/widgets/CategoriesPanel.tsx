import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Lock, Plus, Trash2 } from 'lucide-react';
import type { CategoriesAdapter } from '@/categories/categoriesAdapter';
import {
  CategoryInUseError,
  CategoryNotFoundError,
  DuplicateCategoryError,
  InvalidCategoryNameError,
  SystemCategoryError,
} from '@/categories/errors';
import type { ListedCategory } from '@/categories/types';
import { useUiPrefsStore } from '@/state/uiPrefsStore';

export type CategoriesPanelHeaderId = 'jim-categories-panel-header';
export const CATEGORIES_PANEL_HEADER_ID = 'jim-categories-panel-header';

export type NoticeFn = (message: string, tone?: 'info' | 'success' | 'error') => void;

export interface CategoriesPanelProps {
  readonly adapter: CategoriesAdapter;
  readonly onChange: () => void;
  readonly notify?: NoticeFn;
}

export function CategoriesPanel({ adapter, onChange, notify }: CategoriesPanelProps) {
  const collapsed = useUiPrefsStore((s) => s.categoriesPanelCollapsed);
  const toggle = useUiPrefsStore((s) => s.toggleCategoriesPanelCollapsed);
  const [rows, setRows] = useState<readonly ListedCategory[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setRows(adapter.list());
  }, [adapter, tick]);

  const refresh = useCallback(() => {
    setTick((n) => n + 1);
    onChange();
  }, [onChange]);

  const count = rows.length;
  const ChevronIcon = collapsed ? ChevronRight : ChevronDown;

  return (
    <section className="jim-categories-panel" aria-labelledby={CATEGORIES_PANEL_HEADER_ID}>
      <header
        className="jim-categories-panel__header"
        id={CATEGORIES_PANEL_HEADER_ID}
        tabIndex={0}
        role="button"
        aria-expanded={!collapsed}
        aria-controls="jim-categories-panel-body"
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle();
          }
        }}
      >
        <ChevronIcon size={16} aria-hidden className="jim-categories-panel__chevron" />
        <h3 className="jim-categories-panel__title">Categories</h3>
        <span className="jim-categories-panel__count" aria-label={`${count} categories`}>
          ({count})
        </span>
      </header>
      {!collapsed && (
        <div id="jim-categories-panel-body" className="jim-categories-panel__body">
          <AddCategoryForm adapter={adapter} onAdded={refresh} notify={notify} />
          {rows.length === 0 ? (
            <p className="jim-empty-hint">No categories yet.</p>
          ) : (
            <ul className="jim-categories-list">
              {rows.map((row) => (
                <CategoryRow
                  key={row.name}
                  row={row}
                  adapter={adapter}
                  onChange={refresh}
                  notify={notify}
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

interface AddCategoryFormProps {
  readonly adapter: CategoriesAdapter;
  readonly onAdded: () => void;
  readonly notify?: NoticeFn;
}

function AddCategoryForm({ adapter, onAdded, notify }: AddCategoryFormProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = adapter.add(name);
      setName('');
      notify?.(`Added category "${created.name}".`, 'success');
      onAdded();
    } catch (err) {
      setError(formatError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      className="jim-categories-panel__add"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        type="text"
        className="jim-categories-panel__add-input"
        aria-label="New category name"
        placeholder="Add a category"
        value={name}
        maxLength={60}
        onChange={(e) => {
          setName(e.target.value);
          if (error) setError(null);
        }}
      />
      <button
        type="submit"
        className="jim-primary jim-categories-panel__add-btn"
        disabled={submitting || name.trim().length === 0}
      >
        <Plus size={14} aria-hidden />
        <span>Add</span>
      </button>
      {error && (
        <p className="jim-categories-panel__error" role="alert">
          ⚠ {error}
        </p>
      )}
    </form>
  );
}

interface CategoryRowProps {
  readonly row: ListedCategory;
  readonly adapter: CategoriesAdapter;
  readonly onChange: () => void;
  readonly notify?: NoticeFn;
}

type RemoveState = 'idle' | 'confirm';

function CategoryRow({ row, adapter, onChange, notify }: CategoryRowProps) {
  const [draftName, setDraftName] = useState(row.name);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [removeState, setRemoveState] = useState<RemoveState>('idle');
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  const dirty = draftName !== row.name;
  const isSystem = row.is_system;

  const onSave = () => {
    if (!dirty || renaming || isSystem) return;
    setRenaming(true);
    setRenameError(null);
    try {
      const result = adapter.rename(row.name, draftName);
      notify?.(
        `Renamed "${row.name}" → "${draftName.trim()}" (${result.txnsAffected} transactions updated).`,
        'success',
      );
      onChange();
    } catch (err) {
      setRenameError(formatError(err));
    } finally {
      setRenaming(false);
    }
  };

  const onRemoveClick = () => {
    setRemoveError(null);
    setRemoveState('confirm');
  };

  const onConfirmRemove = () => {
    if (removing) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      const reassign = row.usageCount > 0;
      const result = adapter.remove(row.name, { reassignToUncategorized: reassign });
      notify?.(
        reassign
          ? `Removed "${row.name}" — reassigned ${result.reassigned} transactions to Uncategorized.`
          : `Removed "${row.name}".`,
        'success',
      );
      onChange();
    } catch (err) {
      setRemoveError(formatError(err));
      setRemoving(false);
      return;
    }
  };

  return (
    <li className={`jim-categories-row ${isSystem ? 'jim-categories-row--system' : ''}`}>
      <input
        type="text"
        className="jim-categories-row__input"
        aria-label={`Rename ${row.name}`}
        value={draftName}
        maxLength={60}
        disabled={isSystem}
        title={isSystem ? 'system category' : undefined}
        onChange={(e) => setDraftName(e.target.value)}
      />
      <span className="jim-categories-row__usage" aria-label={`${row.usageCount} transactions`}>
        used: {row.usageCount}
      </span>
      {isSystem && (
        <span className="jim-badge jim-categories-row__system-badge" title="system category">
          <Lock size={12} aria-hidden /> system
        </span>
      )}
      <span className="jim-action-cluster">
        <button
          type="button"
          className="jim-primary"
          onClick={onSave}
          disabled={!dirty || renaming || isSystem}
          aria-label={`Save rename for ${row.name}`}
        >
          {renaming ? 'Saving…' : 'Save'}
        </button>
        {!isSystem && (
          <button
            type="button"
            className="jim-action-btn jim-danger"
            onClick={onRemoveClick}
            aria-label={`Remove ${row.name}`}
            disabled={removing || removeState === 'confirm'}
          >
            <Trash2 size={14} aria-hidden />
            <span>Remove</span>
          </button>
        )}
      </span>
      {renameError && (
        <p className="jim-categories-row__error" role="alert">
          ⚠ {renameError}
        </p>
      )}
      {removeState === 'confirm' && (
        <RemoveConfirm
          name={row.name}
          usageCount={row.usageCount}
          disabled={removing}
          onCancel={() => {
            setRemoveState('idle');
            setRemoveError(null);
          }}
          onConfirm={onConfirmRemove}
        />
      )}
      {removeError && (
        <p className="jim-categories-row__error" role="alert">
          ⚠ {removeError}
        </p>
      )}
    </li>
  );
}

interface RemoveConfirmProps {
  readonly name: string;
  readonly usageCount: number;
  readonly disabled: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

function RemoveConfirm({ name, usageCount, disabled, onCancel, onConfirm }: RemoveConfirmProps) {
  const inUse = usageCount > 0;
  return (
    <div className="jim-categories-row__confirm" role="dialog" aria-label={`Remove ${name}`}>
      <p>
        {inUse
          ? `Reassign ${usageCount} transaction${usageCount === 1 ? '' : 's'} to Uncategorized and remove "${name}"?`
          : `Remove "${name}"?`}
      </p>
      <span className="jim-action-cluster">
        <button type="button" onClick={onCancel} disabled={disabled}>
          Cancel
        </button>
        <button type="button" className="jim-danger" onClick={onConfirm} disabled={disabled}>
          {inUse ? 'Reassign & remove' : 'Remove'}
        </button>
      </span>
    </div>
  );
}

function formatError(err: unknown): string {
  if (err instanceof DuplicateCategoryError) return 'Category already exists.';
  if (err instanceof SystemCategoryError) return 'System category cannot be modified.';
  if (err instanceof CategoryNotFoundError) return 'Category not found.';
  if (err instanceof CategoryInUseError) return `Category in use (${err.usageCount} transactions).`;
  if (err instanceof InvalidCategoryNameError) {
    return err.reason === 'empty'
      ? 'Name cannot be empty.'
      : 'Name must be 60 characters or fewer.';
  }
  return err instanceof Error ? err.message : 'Unexpected error.';
}

export const __test = { formatError };
