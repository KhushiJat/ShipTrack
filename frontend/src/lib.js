import { useCallback, useEffect, useRef, useState } from 'react';

// Pure logic (statuses, roles, rows, dates) lives in domain.js so it can be unit-tested.
export * from './domain.js';

/* ---------- Hooks ---------- */

export function useAsync(fn, deps = [], { interval } = {}) {
  const [state, set] = useState({ data: null, error: null, loading: true });
  const seq = useRef(0);
  const run = useCallback(
    async (silent) => {
      const id = ++seq.current;
      if (!silent) set((s) => ({ ...s, loading: true }));
      try {
        const data = await fn();
        if (id === seq.current) set({ data, error: null, loading: false });
      } catch (error) {
        if (id === seq.current) set((s) => ({ data: s.data, error, loading: false }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    deps,
  );
  useEffect(() => {
    run(false);
    if (!interval) return undefined;
    const t = setInterval(() => run(true), interval);
    return () => clearInterval(t);
  }, [run, interval]);
  return { ...state, reload: () => run(false) };
}

export function useHashRoute() {
  const read = () =>
    location.hash
      .replace(/^#\/?/, '')
      .split('/')
      .filter(Boolean)
      .map(decodeURIComponent);
  const [parts, setParts] = useState(read);
  useEffect(() => {
    const f = () => setParts(read());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return parts;
}

export const go = (path) => {
  location.hash = path;
};
