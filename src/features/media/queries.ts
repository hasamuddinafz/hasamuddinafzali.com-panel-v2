import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import { uploadMedia } from "@/api/upload";

export type MediaQuery = {
  page: number;
  search?: string;
  folder?: string;
  imagesOnly?: boolean;
  pageSize?: number;
};

export const mediaListOptions = (query: MediaQuery) =>
  queryOptions({
    queryKey: ["media", "list", query],
    queryFn: () => unwrap(api.GET("/api/v1/admin/media", { params: { query } })),
    placeholderData: keepPreviousData,
  });

export const mediaFoldersOptions = queryOptions({
  queryKey: ["media", "folders"],
  queryFn: () => unwrap(api.GET("/api/v1/admin/media/folders")),
});

/** Uploads files one after another and reports each failure by name. */
export function useUpload(onUploaded?: (id: string) => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ files, folder }: { files: File[]; folder?: string }) => {
      let count = 0;

      for (const file of files) {
        try {
          const result = await uploadMedia(file, folder);
          onUploaded?.(result.asset.id);
          count++;
        } catch (error) {
          toast.error(`${file.name}: ${errorMessage(error)}`);
        }
      }

      return count;
    },
    onSuccess: (count) => {
      if (count > 0) toast.success(count === 1 ? "File uploaded." : `${count} files uploaded.`);
      return queryClient.invalidateQueries({ queryKey: ["media"] });
    },
  });
}
