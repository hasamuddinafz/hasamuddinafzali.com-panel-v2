import createClient from "openapi-fetch";
import { API_URL } from "@/lib/env";
import { ApiError, type ProblemBody } from "./errors";
import type { paths } from "./schema";
import { refreshSession, session } from "./session";

const NO_RETRY = ["/api/v1/auth/login", "/api/v1/auth/refresh", "/api/v1/auth/logout"];

function withToken(request: Request): Request {
  const { token } = session.get();

  if (token) {
    request.headers.set("Authorization", `Bearer ${token}`);
  }

  return request;
}

/** Adds the access token. After a 401 it refreshes once and sends the request again. */
export async function authFetch(request: Request): Promise<Response> {
  const spare = request.clone();
  const response = await fetch(withToken(request));
  const path = new URL(request.url).pathname;

  if (response.status !== 401 || NO_RETRY.some((prefix) => path.startsWith(prefix))) {
    return response;
  }

  return (await refreshSession()) ? fetch(withToken(spare)) : response;
}

export const api = createClient<paths>({
  baseUrl: API_URL,
  credentials: "include",
  fetch: authFetch,
});

type Result<T> = { data?: T; error?: unknown; response: Response };

/** Returns the data of a call, or throws an ApiError. */
export async function unwrap<T>(call: Promise<Result<T>>): Promise<T> {
  const { data, error, response } = await call;

  if (!response.ok) {
    throw new ApiError(response.status, typeof error === "object" ? (error as ProblemBody) : undefined);
  }

  return data as T;
}
