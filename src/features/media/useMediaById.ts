import { useQueries } from "@tanstack/react-query";
import { api, unwrap } from "@/api/client";
import type { Media } from "@/api/types";

/** The files behind a list of ids. Files that are already loaded are not asked for again. */
export function useMediaList(ids: readonly string[], known: readonly (Media | null | undefined)[]): Media[] {
  const loaded = new Map(known.filter((x): x is Media => !!x).map((x) => [x.id, x]));
  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: ["media", "item", id],
      queryFn: () => unwrap(api.GET("/api/v1/admin/media/{id}", { params: { path: { id } } })),
      enabled: !loaded.has(id),
      staleTime: 60_000,
    })),
  });

  return ids.map((id, index) => loaded.get(id) ?? results[index]?.data?.asset).filter((x): x is Media => !!x);
}
