export type ProblemBody = {
  title?: string | null;
  detail?: string | null;
  status?: number | null;
  code?: string;
  errors?: Record<string, string[]>;
};

/** A failed API call, with the plain message the server sent. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string[]>;

  constructor(status: number, body?: ProblemBody) {
    super(body?.title || body?.detail || "Something went wrong. Please try again.");
    this.name = "ApiError";
    this.status = status;
    this.code = body?.code ?? "unknown";
    this.fields = body?.errors ?? {};
  }

  get isStale() {
    return this.code === "stale_version";
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const first = Object.values(error.fields)[0]?.[0];
    return error.code === "validation_failed" && first ? first : error.message;
  }

  if (error instanceof TypeError) {
    return "The server cannot be reached. Check your connection and try again.";
  }

  return "Something went wrong. Please try again.";
}
