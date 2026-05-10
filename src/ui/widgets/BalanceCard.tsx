import { useShallow } from 'zustand/react/shallow';
import { BalanceWidget, type BalanceWidgetProps } from '@/ui/widgets/BalanceWidget';
import { NotificationsPanel } from '@/ui/widgets/NotificationsPanel';
import { useNotificationsStore } from '@/state/notificationsStore';

export type BalanceCardProps = BalanceWidgetProps;

export function BalanceCard(props: BalanceCardProps) {
  const { entries, dismiss, clearAll } = useNotificationsStore(
    useShallow((s) => ({ entries: s.entries, dismiss: s.dismiss, clearAll: s.clearAll })),
  );

  return (
    <article className="jim-balance-card" aria-label="Balance and notifications">
      <div className="jim-balance-card__upper">
        <BalanceWidget {...props} />
      </div>
      <hr className="jim-balance-card__divider" aria-hidden />
      <div className="jim-balance-card__lower">
        <NotificationsPanel entries={entries} onDismiss={dismiss} onClearAll={clearAll} />
      </div>
    </article>
  );
}
