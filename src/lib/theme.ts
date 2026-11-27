import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

const KEY = "admin-theme";
const listeners = new Set<() => void>();

export const currentTheme = (): Theme =>
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;

  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Private windows may refuse storage. The choice then lasts until the page closes.
  }

  listeners.forEach((listener) => listener());
}

export function useTheme() {
  const theme = useSyncExternalStore((notify) => {
    listeners.add(notify);
    return () => listeners.delete(notify);
  }, currentTheme);

  return { theme, toggle: () => setTheme(theme === "dark" ? "light" : "dark") };
}
