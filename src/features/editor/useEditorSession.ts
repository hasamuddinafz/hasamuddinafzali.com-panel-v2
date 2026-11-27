import { useState } from "react";

type Session = { key: number; ids: Set<string>; startedNew: boolean };

const start = (id: string, key: number): Session => ({ key, ids: new Set([id]), startedNew: id === "new" });

/**
 * Keeps one editor open while a new item receives its id, and starts a fresh editor when
 * the person opens another item.
 */
export function useEditorSession(id: string) {
  const [state, setState] = useState(() => start(id, 0));
  let current = state;

  if (!state.ids.has(id)) {
    current = start(id, state.key + 1);
    setState(current);
  }

  return {
    key: current.key,
    startedNew: current.startedNew,
    // Changed at once, so it is known before the address changes.
    adopt: (newId: string) => {
      current.ids.delete("new");
      current.ids.add(newId);
    },
  };
}
