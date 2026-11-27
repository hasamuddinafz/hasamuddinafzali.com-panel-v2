import { api, unwrap } from "@/api/client";
import { session } from "@/api/session";
import type { Schemas } from "@/api/types";

// The temporary token between the password and the code. Kept in memory only.
let twoFactorToken: string | null = null;

export const pendingTwoFactor = () => twoFactorToken;

export const clearPendingTwoFactor = () => {
  twoFactorToken = null;
};

export async function signIn(email: string, password: string): Promise<"signed-in" | "needs-code"> {
  const { data, response, error } = await api.POST("/api/v1/auth/login", { body: { email, password } });
  // Throws for a failed sign in.
  const body = await unwrap(Promise.resolve({ data, error, response }));

  if (response.status === 202) {
    twoFactorToken = (body as unknown as Schemas["TwoFactorRequiredResponse"]).twoFactorToken;
    return "needs-code";
  }

  session.signedIn(body as Schemas["AuthResponse"]);
  return "signed-in";
}

export async function signInWithCode(code: string): Promise<void> {
  const body = await unwrap(
    api.POST("/api/v1/auth/login/2fa", { body: { twoFactorToken: twoFactorToken ?? "", code } }),
  );
  twoFactorToken = null;
  session.signedIn(body);
}

export async function signOut(): Promise<void> {
  try {
    await api.POST("/api/v1/auth/logout");
  } finally {
    session.clear();
  }
}

/** Only paths of this app, so a link cannot send someone to another site. */
export function safeRedirect(value: unknown): string {
  return typeof value === "string" && /^\/(?![/\\])/.test(value) && !value.startsWith("/login") ? value : "/";
}
