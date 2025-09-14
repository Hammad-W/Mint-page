import { useEffect, useRef } from 'react';

/**
 * Production-ready hook for cleanup timers with consistent return types
 */
export const useAutoCleanupMessage = (
  success: string | null,
  error: string | null,
  setSuccess: (value: string | null) => void,
  setError: (value: string | null) => void,
  delay: number = 5000
): void => {
  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess(null);
        setError(null);
      }, delay);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [success, error, setSuccess, setError, delay]);
};

/**
 * Production-ready interval hook with proper cleanup
 */
export const useInterval = (callback: () => void, delay: number | null): void => {
  const savedCallback = useRef<() => void>();

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (delay !== null) {
      const interval = setInterval(() => {
        if (savedCallback.current) {
          savedCallback.current();
        }
      }, delay);
      return () => clearInterval(interval);
    }
    return undefined;
  }, [delay]);
};

/**
 * Production-ready async effect hook
 */
export const useAsyncEffect = (
  effect: () => Promise<void | (() => void)>,
  dependencies: React.DependencyList
): void => {
  useEffect(() => {
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    effect()
      .then((result) => {
        if (!cancelled && typeof result === 'function') {
          cleanup = result;
        }
      })
      .catch((error) => {
        if (!cancelled) {
          console.error('Async effect error:', error);
        }
      });

    return () => {
      cancelled = true;
      if (cleanup) {
        cleanup();
      }
    };
  }, [effect, ...dependencies]);
};