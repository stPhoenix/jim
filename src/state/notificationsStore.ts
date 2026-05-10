import { create } from 'zustand';

export const NOTIFICATION_TONES = ['info', 'success', 'warn', 'error'] as const;
export type NotificationTone = (typeof NOTIFICATION_TONES)[number];

export const MAX_NOTIFICATION_ENTRIES = 50;

export interface NotificationEntry {
  readonly id: string;
  readonly tone: NotificationTone;
  readonly message: string;
  readonly event: string;
  readonly running: boolean;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface NotificationsState {
  readonly entries: readonly NotificationEntry[];
}

export interface NotificationsActions {
  push(entry: PushArgs): string;
  markDone(id: string, patch: { tone: NotificationTone; message?: string }): void;
  dismiss(id: string): void;
  clearAll(): void;
}

export interface PushArgs {
  readonly tone: NotificationTone;
  readonly message: string;
  readonly event: string;
  readonly running?: boolean;
  readonly id?: string;
  readonly now?: number;
}

export type NotificationsStore = NotificationsState & NotificationsActions;

export const DEFAULT_NOTIFICATIONS_STATE: NotificationsState = { entries: [] };

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `notif-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

export const useNotificationsStore = create<NotificationsStore>((set) => ({
  ...DEFAULT_NOTIFICATIONS_STATE,
  push: (args) => {
    const id = args.id ?? generateId();
    const now = args.now ?? Date.now();
    const entry: NotificationEntry = {
      id,
      tone: args.tone,
      message: args.message,
      event: args.event,
      running: args.running ?? false,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => {
      const next = [entry, ...s.entries];
      return {
        entries:
          next.length > MAX_NOTIFICATION_ENTRIES ? next.slice(0, MAX_NOTIFICATION_ENTRIES) : next,
      };
    });
    return id;
  },
  markDone: (id, patch) =>
    set((s) => ({
      entries: s.entries.map((e) =>
        e.id === id
          ? {
              ...e,
              tone: patch.tone,
              message: patch.message ?? e.message,
              running: false,
              updatedAt: Date.now(),
            }
          : e,
      ),
    })),
  dismiss: (id) => set((s) => ({ entries: s.entries.filter((e) => e.id !== id) })),
  clearAll: () => set({ entries: [] }),
}));
