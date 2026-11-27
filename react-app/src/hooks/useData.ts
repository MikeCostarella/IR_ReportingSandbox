import { useEffect, useState } from "react";

export const DATA_BASE = `${import.meta.env.BASE_URL}data/`;

export function dataUrl(name: string): string {
  return DATA_BASE + name;
}

interface State<T> { data: T | null; error: string | null; loading: boolean }

const cache = new Map<string, unknown>();

/** Fetch one of the JSON files staged by tools/build-data.py, cached per session. */
export function useData<T>(name: string): State<T> {
  const [state, setState] = useState<State<T>>(() =>
    cache.has(name) ? { data: cache.get(name) as T, error: null, loading: false } : { data: null, error: null, loading: true },
  );
  useEffect(() => {
    if (cache.has(name)) {
      setState({ data: cache.get(name) as T, error: null, loading: false });
      return;
    }
    let live = true;
    fetch(dataUrl(name))
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
        return r.json() as Promise<T>;
      })
      .then((d) => {
        cache.set(name, d);
        if (live) setState({ data: d, error: null, loading: false });
      })
      .catch((e: unknown) => {
        if (live) setState({ data: null, error: e instanceof Error ? e.message : String(e), loading: false });
      });
    return () => {
      live = false;
    };
  }, [name]);
  return state;
}
