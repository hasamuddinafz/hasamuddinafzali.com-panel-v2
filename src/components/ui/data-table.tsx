import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { cx } from "@/lib/format";
import { Button } from "./button";
import { Menu, MenuCheckItem } from "./menu";

declare module "@tanstack/react-table" {
  // The generic names must match the library.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    label?: string;
    /** The sort key the server understands. */
    sortKey?: string;
    className?: string;
  }
}

function readVisibility(key: string): VisibilityState {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}") as VisibilityState;
  } catch {
    return {};
  }
}

/** A table with sorting on the server, a column chooser and bulk actions. */
export function DataTable<T extends { id: string }>({
  name,
  data,
  columns,
  sort,
  onSort,
  toolbar,
  bulkActions,
}: {
  /** Names the table for screen readers and saved column choices. */
  name: string;
  data: T[];
  columns: ColumnDef<T, unknown>[];
  sort?: string;
  onSort?: (sort: string) => void;
  toolbar?: ReactNode;
  bulkActions?: (selected: T[], clear: () => void) => ReactNode;
}) {
  const storageKey = `admin-columns-${name}`;
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [visibility, setVisibility] = useState<VisibilityState>(() => readVisibility(storageKey));

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(visibility));
    } catch {
      // The choice is only a convenience.
    }
  }, [storageKey, visibility]);

  const selectColumn: ColumnDef<T, unknown> = {
    id: "select",
    enableHiding: false,
    meta: { className: "w-10" },
    header: ({ table }) => (
      <input
        type="checkbox"
        className="accent-accent size-4"
        aria-label="Select all rows"
        checked={table.getIsAllRowsSelected()}
        ref={(input) => {
          if (input) input.indeterminate = table.getIsSomeRowsSelected();
        }}
        onChange={table.getToggleAllRowsSelectedHandler()}
      />
    ),
    cell: ({ row, table }) => {
      const index = table.getRowModel().rows.findIndex((x) => x.id === row.id);
      return (
        <input
          type="checkbox"
          className="accent-accent size-4"
          aria-label={`Select row ${index + 1}`}
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
        />
      );
    },
  };

  const table = useReactTable({
    data,
    columns: bulkActions ? [selectColumn, ...columns] : columns,
    state: { rowSelection: selection, columnVisibility: visibility },
    onRowSelectionChange: setSelection,
    onColumnVisibilityChange: setVisibility,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
  });

  const selected = table.getSelectedRowModel().rows.map((row) => row.original);
  const hideable = table.getAllLeafColumns().filter((column) => column.getCanHide());

  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {toolbar}
        <div className="ml-auto">
          <Menu
            label="Columns"
            trigger={
              <Button size="sm">
                <Columns3 aria-hidden className="size-4" />
                Columns
              </Button>
            }
          >
            {hideable.map((column) => (
              <MenuCheckItem
                key={column.id}
                checked={column.getIsVisible()}
                onChange={(visible) => column.toggleVisibility(visible)}
              >
                {column.columnDef.meta?.label ?? column.id}
              </MenuCheckItem>
            ))}
          </Menu>
        </div>
      </div>

      {bulkActions && selected.length > 0 && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="border-accent bg-raised animate-rise mb-3 flex flex-wrap items-center gap-2 rounded-md border px-3 py-2"
        >
          <span className="text-sm font-medium">{selected.length} selected</span>
          {bulkActions(selected, () => setSelection({}))}
        </div>
      )}

      {/* Focusable, so people who use the keyboard can scroll a wide table. */}
      <div
        className="border-line bg-raised overflow-x-auto rounded-lg border"
        role="region"
        aria-label={`${name} table`}
        tabIndex={0}
      >
        <table className="w-full text-left text-sm">
          <thead className="border-line border-b">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const meta = header.column.columnDef.meta;
                  const key = meta?.sortKey;
                  const direction =
                    key && sort === key ? "ascending" : key && sort === `-${key}` ? "descending" : null;
                  const content = flexRender(header.column.columnDef.header, header.getContext());

                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={direction ?? undefined}
                      className={cx("label-mono px-3 py-2.5 font-medium", meta?.className)}
                    >
                      {key && onSort ? (
                        <button
                          type="button"
                          className="hover:text-ink inline-flex items-center gap-1 uppercase"
                          onClick={() => onSort(sort === key ? `-${key}` : key)}
                        >
                          {content}
                          {direction === "ascending" ? (
                            <ArrowUp aria-hidden className="size-3.5" />
                          ) : direction === "descending" ? (
                            <ArrowDown aria-hidden className="size-3.5" />
                          ) : (
                            <ArrowUpDown aria-hidden className="size-3.5 opacity-50" />
                          )}
                        </button>
                      ) : (
                        content
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="border-line hover:bg-surface border-b last:border-b-0">
                {row.getVisibleCells().map((cell) => (
                  <td
                    key={cell.id}
                    className={cx("px-3 py-2.5 align-middle", cell.column.columnDef.meta?.className)}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
