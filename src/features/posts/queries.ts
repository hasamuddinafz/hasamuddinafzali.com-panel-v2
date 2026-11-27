import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api, unwrap } from "@/api/client";
import type { ContentStatus } from "@/api/types";

export type PostSearch = {
  page?: number;
  search?: string;
  status?: ContentStatus;
  tag?: string;
  sort?: string;
};

export const postListOptions = (search: PostSearch) =>
  queryOptions({
    queryKey: ["posts", "list", search],
    queryFn: () => unwrap(api.GET("/api/v1/admin/posts", { params: { query: { ...search, pageSize: 20 } } })),
    placeholderData: keepPreviousData,
  });

export const postOptions = (id: string) =>
  queryOptions({
    queryKey: ["posts", "item", id],
    queryFn: () => unwrap(api.GET("/api/v1/admin/posts/{id}", { params: { path: { id } } })),
  });

export const tagsOptions = queryOptions({
  queryKey: ["tags"],
  queryFn: () => unwrap(api.GET("/api/v1/admin/tags")),
});
