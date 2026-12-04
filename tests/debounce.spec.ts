import { describe, expect, it, vi } from 'vitest';
import { createDebounce } from '../miniprogram/utils/debounce';
import { SEARCH_DEBOUNCE_MS } from '../miniprogram/utils/resource-query';

describe('debounce', () => {
  it('calls the function once after the window', async () => {
    const spy = vi.fn();
    const debounced = createDebounce(spy, SEARCH_DEBOUNCE_MS);
    debounced('a');
    debounced('b');
    debounced('c');
    expect(spy).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS + 60));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('c');
  });

  it('can be cancelled', async () => {
    const spy = vi.fn();
    const debounced = createDebounce(spy, SEARCH_DEBOUNCE_MS);
    debounced('a');
    debounced.cancel();
    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS + 60));
    expect(spy).not.toHaveBeenCalled();
  });

  it('can be flushed', () => {
    const spy = vi.fn();
    const debounced = createDebounce(spy, SEARCH_DEBOUNCE_MS);
    debounced('a');
    debounced.flush();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('a');
  });
});
