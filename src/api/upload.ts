import { API_URL } from "@/lib/env";
import { authFetch } from "./client";
import { ApiError, type ProblemBody } from "./errors";
import type { Schemas } from "./types";

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const ACCEPTED_FILES = ".jpg,.jpeg,.png,.webp,.avif,.gif,.pdf";

export async function uploadMedia(
  file: File,
  folder?: string,
  altText?: string,
): Promise<Schemas["MediaDetailDto"]> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(400, { title: `${file.name} is larger than 15 MB.`, code: "too_large" });
  }

  const form = new FormData();
  form.append("File", file);
  if (folder) form.append("Folder", folder);
  if (altText) form.append("AltText", altText);

  const response = await authFetch(
    new Request(`${API_URL}/api/v1/admin/media`, { method: "POST", body: form }),
  );
  const body = (await response.json().catch(() => undefined)) as unknown;

  if (!response.ok) {
    throw new ApiError(response.status, body as ProblemBody);
  }

  return body as Schemas["MediaDetailDto"];
}
