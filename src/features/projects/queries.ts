import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api, unwrap } from "@/api/client";
import type { ContentStatus, ProjectCategory } from "@/api/types";

export type ProjectSearch = {
  page?: number;
  search?: string;
  status?: ContentStatus;
  category?: ProjectCategory;
  sort?: string;
  view?: "order";
};

export const projectListOptions = ({ view: _view, ...search }: ProjectSearch) =>
  queryOptions({
    queryKey: ["projects", "list", search],
    queryFn: () =>
      unwrap(api.GET("/api/v1/admin/projects", { params: { query: { ...search, pageSize: 20 } } })),
    placeholderData: keepPreviousData,
  });

/** Every project in website order, for the reorder list. */
export const projectOrderOptions = queryOptions({
  queryKey: ["projects", "order"],
  queryFn: async () => {
    const first = await unwrap(
      api.GET("/api/v1/admin/projects", { params: { query: { pageSize: 100, sort: "sortOrder" } } }),
    );
    const items = [...first.items];

    for (let page = 2; items.length < first.total; page++) {
      const next = await unwrap(
        api.GET("/api/v1/admin/projects", { params: { query: { page, pageSize: 100, sort: "sortOrder" } } }),
      );
      if (next.items.length === 0) break;
      items.push(...next.items);
    }

    return items;
  },
});

export const projectOptions = (id: string) =>
  queryOptions({
    queryKey: ["projects", "item", id],
    queryFn: () => unwrap(api.GET("/api/v1/admin/projects/{id}", { params: { path: { id } } })),
  });
