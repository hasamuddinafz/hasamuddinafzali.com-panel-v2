import { API_URL } from "@/lib/env";
import type { Schemas, User } from "./types";

type State = { token: string | null; user: User | null };

// The access token lives in memory only. It is never written to storage.
let state: State = { token: null, user: null };
const listeners = new Set<() => void>();
let refreshing: Promise<boolean> | null = null;

function update(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

export const session = {
  get: () => state,
  signedIn: (auth: Schemas["AuthResponse"]) => update({ token: auth.accessToken, user: auth.user }),
  setUser: (user: User) => update({ ...state, user }),
  clear: () => update({ token: null, user: null }),
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

async function requestRefresh(): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(`${API_URL}/api/v1/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });

    if (response.ok) {
      session.signedIn((await response.json()) as Schemas["AuthResponse"]);
      return true;
    }

    // Two requests met at the same moment. The newer cookie works on a second try.
    if (response.status !== 409) {
      break;
    }
  }

  session.clear();
  return false;
}

/**
 * Gets a new access token with the refresh cookie. Only one refresh runs at a time,
 * also across tabs, because each refresh token can be used only once.
 */
export function refreshSession(): Promise<boolean> {
  if (refreshing) return refreshing;

  const run = async (): Promise<boolean> =>
    navigator.locks
      ? await navigator.locks.request("admin-session-refresh", requestRefresh)
      : requestRefresh();

  refreshing = run().finally(() => {
    refreshing = null;
  });

  return refreshing;
}
