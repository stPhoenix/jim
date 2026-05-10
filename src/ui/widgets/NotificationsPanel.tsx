import { AlertTriangle, CheckCircle2, Info, Loader2, Trash2, X, XCircle } from 'lucide-react';
import type { NotificationEntry, NotificationTone } from '@/state/notificationsStore';

export interface NotificationsPanelProps {
  readonly entries: readonly NotificationEntry[];
  readonly onDismiss: (id: string) => void;
  readonly onClearAll: () => void;
  readonly title?: string;
}

export function NotificationsPanel({
  entries,
  onDismiss,
  onClearAll,
  title = 'Notifications',
}: NotificationsPanelProps) {
  const hasEntries = entries.length > 0;

  return (
    <section className="jim-notifications-panel" aria-label={title}>
      <header className="jim-notifications-header">
        <span className="jim-notifications-title">{title}</span>
        {hasEntries && (
          <button
            type="button"
            className="jim-notifications-clear"
            onClick={onClearAll}
            aria-label="Clear all notifications"
          >
            <Trash2 size={12} aria-hidden /> Clear
          </button>
        )}
      </header>
      {hasEntries ? (
        <ul className="jim-notifications-list" aria-live="polite" aria-relevant="additions">
          {entries.map((e) => (
            <li
              key={e.id}
              className={`jim-notifications-item jim-notifications-item--${e.tone}${
                e.running ? ' jim-notifications-item--running' : ''
              }`}
            >
              <span className="jim-notifications-item-icon" aria-hidden>
                <ToneIcon tone={e.tone} running={e.running} />
              </span>
              <span className="jim-notifications-item-message">{e.message}</span>
              <button
                type="button"
                className="jim-notifications-item-dismiss"
                onClick={() => onDismiss(e.id)}
                aria-label={`Dismiss notification: ${e.message}`}
              >
                <X size={12} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="jim-notifications-empty">No recent activity</p>
      )}
    </section>
  );
}

interface ToneIconProps {
  readonly tone: NotificationTone;
  readonly running: boolean;
}

function ToneIcon({ tone, running }: ToneIconProps) {
  if (running) return <Loader2 size={14} className="jim-notifications-spin" />;
  switch (tone) {
    case 'success':
      return <CheckCircle2 size={14} />;
    case 'warn':
      return <AlertTriangle size={14} />;
    case 'error':
      return <XCircle size={14} />;
    case 'info':
    default:
      return <Info size={14} />;
  }
}
