interface EmptyStateProps {
  readonly title: string;
  readonly hint?: string;
}

export function EmptyState({ title, hint }: EmptyStateProps) {
  return (
    <div className="jim-empty-state" role="status">
      <p className="jim-empty-title">{title}</p>
      {hint !== undefined && <p className="jim-empty-hint">{hint}</p>}
    </div>
  );
}
