/**
 * Minimal, dependency-free debounce with cancel and flush.
 *
 * Kept free of any wx API so it can be unit tested with fake timers.
 */

export interface Debounced<T extends (...args: never[]) => void> {
  (...args: Parameters<T>): void;
  /** Drop the pending call without invoking it. */
  cancel(): void;
  /** Invoke the pending call immediately (if any) and clear the timer. */
  flush(): void;
}

/**
 * @param fn   the call to delay
 * @param waitMs  debounce window in milliseconds
 */
export function createDebounce<T extends (...args: never[]) => void>(fn: T, waitMs: number): Debounced<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastArgs: Parameters<T> | null = null;

  const clear = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const debounced = ((...args: Parameters<T>) => {
    lastArgs = args;
    clear();
    timer = setTimeout(() => {
      timer = null;
      const pending = lastArgs;
      lastArgs = null;
      if (pending !== null) {
        fn(...pending);
      }
    }, waitMs);
  }) as Debounced<T>;

  debounced.cancel = () => {
    clear();
    lastArgs = null;
  };

  debounced.flush = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
      const pending = lastArgs;
      lastArgs = null;
      if (pending !== null) {
        fn(...pending);
      }
    }
  };

  return debounced;
}
