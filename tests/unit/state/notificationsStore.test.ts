import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATIONS_STATE,
  MAX_NOTIFICATION_ENTRIES,
  useNotificationsStore,
} from '@/state/notificationsStore';

describe('useNotificationsStore', () => {
  beforeEach(() => {
    useNotificationsStore.setState({ ...DEFAULT_NOTIFICATIONS_STATE });
  });

  it('default state has no entries', () => {
    expect(useNotificationsStore.getState().entries).toEqual([]);
  });

  it('push adds an entry, returns its id, and prepends newest-first', () => {
    const { push } = useNotificationsStore.getState();
    const id1 = push({ tone: 'info', message: 'first', event: 'a' });
    const id2 = push({ tone: 'success', message: 'second', event: 'b' });
    const entries = useNotificationsStore.getState().entries;
    expect(entries).toHaveLength(2);
    expect(entries[0]?.id).toBe(id2);
    expect(entries[0]?.message).toBe('second');
    expect(entries[1]?.id).toBe(id1);
  });

  it('push respects supplied id and now', () => {
    useNotificationsStore.getState().push({
      id: 'fixed-id',
      tone: 'warn',
      message: 'hello',
      event: 'evt',
      now: 1_700_000_000_000,
    });
    const e = useNotificationsStore.getState().entries[0];
    expect(e?.id).toBe('fixed-id');
    expect(e?.createdAt).toBe(1_700_000_000_000);
    expect(e?.updatedAt).toBe(1_700_000_000_000);
    expect(e?.running).toBe(false);
  });

  it('push enforces ring buffer of MAX_NOTIFICATION_ENTRIES, dropping oldest', () => {
    const { push } = useNotificationsStore.getState();
    for (let i = 0; i < MAX_NOTIFICATION_ENTRIES + 5; i++) {
      push({ tone: 'info', message: `e${i}`, event: 'bulk', id: `id-${i}` });
    }
    const entries = useNotificationsStore.getState().entries;
    expect(entries).toHaveLength(MAX_NOTIFICATION_ENTRIES);
    expect(entries[0]?.id).toBe(`id-${MAX_NOTIFICATION_ENTRIES + 4}`);
    expect(entries[entries.length - 1]?.id).toBe('id-5');
  });

  it('markDone flips running to false and updates tone + message', () => {
    const id = useNotificationsStore.getState().push({
      tone: 'info',
      message: 'starting…',
      event: 'op',
      running: true,
    });
    useNotificationsStore.getState().markDone(id, { tone: 'success', message: 'done' });
    const e = useNotificationsStore.getState().entries[0];
    expect(e?.running).toBe(false);
    expect(e?.tone).toBe('success');
    expect(e?.message).toBe('done');
  });

  it('markDone keeps existing message when none provided', () => {
    const id = useNotificationsStore.getState().push({
      tone: 'info',
      message: 'starting…',
      event: 'op',
      running: true,
    });
    useNotificationsStore.getState().markDone(id, { tone: 'error' });
    const e = useNotificationsStore.getState().entries[0];
    expect(e?.tone).toBe('error');
    expect(e?.message).toBe('starting…');
    expect(e?.running).toBe(false);
  });

  it('markDone is a no-op for unknown id', () => {
    useNotificationsStore.getState().push({ tone: 'info', message: 'x', event: 'e', id: 'a' });
    useNotificationsStore.getState().markDone('missing', { tone: 'success' });
    expect(useNotificationsStore.getState().entries[0]?.tone).toBe('info');
  });

  it('dismiss removes the entry by id', () => {
    const { push, dismiss } = useNotificationsStore.getState();
    push({ tone: 'info', message: 'a', event: 'e', id: 'a' });
    push({ tone: 'info', message: 'b', event: 'e', id: 'b' });
    dismiss('a');
    const entries = useNotificationsStore.getState().entries;
    expect(entries).toHaveLength(1);
    expect(entries[0]?.id).toBe('b');
  });

  it('clearAll empties the entries list', () => {
    const { push, clearAll } = useNotificationsStore.getState();
    push({ tone: 'info', message: 'a', event: 'e' });
    push({ tone: 'info', message: 'b', event: 'e' });
    clearAll();
    expect(useNotificationsStore.getState().entries).toEqual([]);
  });
});
