'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

/** Loads a path, reloads it on an interval, and ignores answers to outdated requests. */
export function useData<T>(path: string, refreshMs = 0) {
  const [state, setState] = useState<{ path: string; data: T | null; error: string }>({
    path,
    data: null,
    error: '',
  });
  const latest = useRef(0);

  const load = useCallback(
    async (suffix = '') => {
      const request = ++latest.current;
      try {
        const data = await api<T>(path + suffix);
        if (request === latest.current) setState({ path, data, error: '' });
      } catch (err) {
        const error = err instanceof Error ? err.message : 'Request failed';
        if (request === latest.current) {
          setState((old) => ({ path, data: old.path === path ? old.data : null, error }));
        }
      }
    },
    [path],
  );

  useEffect(() => {
    const first = setTimeout(() => load(), 0);
    const timer = refreshMs ? setInterval(() => load(), refreshMs) : undefined;
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load, refreshMs]);

  const current = state.path === path;
  return {
    data: current ? state.data : null,
    error: current ? state.error : '',
    loading: !current || (!state.data && !state.error),
    reload: load,
  };
}
