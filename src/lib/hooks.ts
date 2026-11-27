import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { session } from "@/api/session";

export const useSession = () => useSyncExternalStore(session.subscribe, session.get);

export const useIsOwner = () => useSession().user?.role === "Owner";

export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

/** A value that is always current inside timers and event listeners. */
export function useLatest<T>(value: T) {
  const ref = useRef(value);

  useEffect(() => {
    ref.current = value;
  });

  return ref;
}

export type Shortcut = "mod+s" | "mod+enter" | "mod+k";

/** Keyboard shortcuts with Ctrl on Windows and Linux, and Cmd on a Mac. */
export function useShortcut(shortcut: Shortcut, handler: () => void, enabled = true) {
  const latest = useLatest(handler);

  useEffect(() => {
    if (!enabled) return;
    const key = shortcut.slice("mod+".length);

    const listen = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === key) {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) latest.current();
      }
    };

    // Capture, so the text editor does not take the keys first.
    window.addEventListener("keydown", listen, true);
    return () => window.removeEventListener("keydown", listen, true);
  }, [shortcut, enabled, latest]);
}

export function useInterval(callback: () => void, delay: number | null) {
  const latest = useLatest(callback);

  useEffect(() => {
    if (delay === null) return;
    const timer = setInterval(() => latest.current(), delay);
    return () => clearInterval(timer);
  }, [delay, latest]);
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
  );
}
