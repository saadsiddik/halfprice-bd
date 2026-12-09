"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "stored-value-change";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** localStorage-backed value that is SSR-safe (server renders `fallback`). */
export function useStoredValue<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  const value = useSyncExternalStore(
    subscribe,
    () => {
      const v = localStorage.getItem(key) as T | null;
      return v && allowed.includes(v) ? v : fallback;
    },
    () => fallback,
  );
  const set = useCallback(
    (next: T) => {
      try { localStorage.setItem(key, next); } catch {}
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [value, set] as const;
}
