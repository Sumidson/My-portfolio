"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const read = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

/** Theme lives on <html data-theme>; an inline script in layout.tsx sets it before paint. */
export function useTheme() {
  const theme = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => "dark" as const,
  );
  const toggle = () => {
    const next = theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("pf:theme", next);
    } catch {
      /* storage unavailable: theme just won't persist */
    }
    listeners.forEach((l) => l());
  };
  return { theme, toggle };
}
