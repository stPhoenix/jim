import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { debounce } from '@/util/debounce';

describe('debounce', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('coalesces multiple calls within the wait window into one invocation', () => {
    const fn = vi.fn();
    const d = debounce(fn, 100);

    d(1);
    d(2);
    d(3);
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(3);
  });

  it('flush() invokes immediately and clears the pending timer', () => {
    const fn = vi.fn();
    const d = debounce(fn, 100);

    d('a');
    d.flush();
    expect(fn).toHaveBeenCalledWith('a');

    vi.advanceTimersByTime(200);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('cancel() drops the pending invocation', () => {
    const fn = vi.fn();
    const d = debounce(fn, 100);

    d('a');
    d.cancel();
    vi.advanceTimersByTime(200);

    expect(fn).not.toHaveBeenCalled();
  });
});
