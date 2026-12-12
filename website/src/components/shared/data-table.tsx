import {
  type ColumnDef,
  type SortingState,
  type VisibilityState,
  type RowData,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, ArrowUpDown, PackageOpen } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveDataViewport } from "./responsive-data-viewport";

declare module "@tanstack/react-table" {
  interface ColumnMeta<TData extends RowData, TValue> {
    align?: "left" | "center" | "right";
    className?: string;
    variant?: "actions" | "code" | "numeric" | "status" | "text";
    wrap?: "break" | "normal" | "nowrap";
  }
}

type TableColumnMeta = {
  align?: "left" | "center" | "right";
  className?: string;
  variant?: "actions" | "code" | "numeric" | "status" | "text";
  wrap?: "break" | "normal" | "nowrap";
};

function getColumnClassName(meta?: TableColumnMeta) {
  const alignClass = {
    center: "text-center",
    left: "text-left",
    right: "text-right",
  }[meta?.align ?? "left"];

  const wrapClass = {
    break: "whitespace-normal break-words",
    normal: "whitespace-normal",
    nowrap: "whitespace-nowrap",
  }[meta?.wrap ?? "nowrap"];

  const variantClass = {
    actions: "w-12",
    code: "font-mono",
    numeric: "tabular-nums",
    status: "",
    text: "",
  }[meta?.variant ?? "text"];

  return [alignClass, wrapClass, variantClass, meta?.className].filter(Boolean).join(" ");
}

function getSortControlClassName(align: TableColumnMeta["align"]) {
  return {
    center: "justify-center text-center",
    left: "justify-start text-left",
    right: "justify-end text-right",
  }[align ?? "left"];
}

export interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  isLoading?: boolean;
  /** Server-side sorting state */
  sorting?: SortingState;
  /** Callback for server-side sort changes */
  onSortingChange?: (sorting: SortingState) => void;
  /** Column visibility map */
  columnVisibility?: VisibilityState;
  /** Row click handler */
  onRowClick?: (row: TData) => void;
  /** Column used for the keyboard-accessible row action. */
  rowNavigationColumnId?: string;
  /** Renders a native link for rows that navigate to a detail route. */
  renderRowNavigationLink?: (
    row: TData,
    content: React.ReactNode,
    props: Pick<React.ComponentProps<"a">, "aria-label" | "onClick">,
  ) => React.ReactNode;
  /** Custom row ID accessor */
  getRowId?: (row: TData) => string;
  /** Accessible name announced for the table. */
  ariaLabel?: string;
  /** Rich empty state rendered when no rows are available. */
  emptyState?: React.ReactNode;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  isLoading = false,
  sorting,
  onSortingChange,
  columnVisibility,
  onRowClick,
  rowNavigationColumnId,
  renderRowNavigationLink,
  getRowId,
  ariaLabel,
  emptyState,
}: DataTableProps<TData, TValue>) {
  const { t } = useTranslation();

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
    state: {
      sorting: sorting ?? [],
      columnVisibility: columnVisibility ?? {},
    },
    onSortingChange: onSortingChange
      ? (updaterOrValue) => {
          const next =
            typeof updaterOrValue === "function" ? updaterOrValue(sorting ?? []) : updaterOrValue;
          onSortingChange(next);
        }
      : undefined,
    getRowId,
  });
  const visibleColumnIds = table.getVisibleLeafColumns().map((column) => column.id);
  const primaryNavigationColumnId =
    rowNavigationColumnId && visibleColumnIds.includes(rowNavigationColumnId)
      ? rowNavigationColumnId
      : visibleColumnIds[0];
  const tableLabel = ariaLabel ?? t("common.dataTable");

  return (
    <ResponsiveDataViewport
      className="rounded-lg border"
      role="region"
      aria-label={t("common.scrollableTable", { label: tableLabel })}
      tabIndex={0}
    >
      {isLoading ? (
        <span role="status" aria-label={t("common.loading")} className="sr-only">
          {t("common.loading")}
        </span>
      ) : null}
      <Table
        aria-label={tableLabel}
        aria-busy={isLoading}
        className="min-w-[48rem]"
        containerProps={{ className: "overflow-visible rounded-none" }}
      >
        <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur-sm">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                return (
                  <TableHead
                    key={header.id}
                    className={getColumnClassName(header.column.columnDef.meta)}
                    aria-sort={
                      sorted === "asc"
                        ? "ascending"
                        : sorted === "desc"
                          ? "descending"
                          : canSort
                            ? "none"
                            : undefined
                    }
                  >
                    {canSort ? (
                      <button
                        type="button"
                        className={[
                          "rl-sort-control flex w-full cursor-pointer select-none items-center gap-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          getSortControlClassName(header.column.columnDef.meta?.align),
                        ].join(" ")}
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                        {canSort && (
                          <span className="size-4 text-muted-foreground">
                            {sorted === "asc" ? (
                              <ArrowUp className="size-4" />
                            ) : sorted === "desc" ? (
                              <ArrowDown className="size-4" />
                            ) : (
                              <ArrowUpDown className="size-4 opacity-50" />
                            )}
                          </span>
                        )}
                      </button>
                    ) : (
                      <span
                        className={[
                          "flex items-center gap-1",
                          getSortControlClassName(header.column.columnDef.meta?.align),
                        ].join(" ")}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </span>
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 5 }).map((_, index) => (
              <TableRow key={`skeleton-${index}`}>
                {table.getVisibleLeafColumns().map((col) => (
                  <TableCell key={col.id}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : table.getRowModel().rows?.length ? (
            table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={row.getIsSelected() && "selected"}
                className={onRowClick ? "rl-data-row cursor-pointer" : "rl-data-row"}
                onClick={
                  onRowClick
                    ? (event) => {
                        const target = event.target as HTMLElement;
                        if (
                          target.closest("button, a, input, select, textarea, [role='menuitem']")
                        ) {
                          return;
                        }
                        onRowClick(row.original);
                      }
                    : undefined
                }
              >
                {row.getVisibleCells().map((cell) => {
                  const content = flexRender(cell.column.columnDef.cell, cell.getContext());
                  const isNavigationCell =
                    onRowClick && cell.column.id === primaryNavigationColumnId;
                  const primaryValue = primaryNavigationColumnId
                    ? row.getValue(primaryNavigationColumnId)
                    : undefined;
                  const rowName =
                    typeof primaryValue === "string" || typeof primaryValue === "number"
                      ? String(primaryValue)
                      : (getRowId?.(row.original) ?? tableLabel);
                  const navigationLabel = t("common.openDetailsFor", { name: rowName });
                  const linkProps: Pick<React.ComponentProps<"a">, "aria-label" | "onClick"> = {
                    "aria-label": navigationLabel,
                    onClick: (event) => event.stopPropagation(),
                  };

                  return (
                    <TableCell
                      key={cell.id}
                      className={getColumnClassName(cell.column.columnDef.meta)}
                    >
                      {isNavigationCell ? (
                        renderRowNavigationLink ? (
                          renderRowNavigationLink(row.original, content, linkProps)
                        ) : (
                          <button
                            type="button"
                            className="max-w-full cursor-pointer appearance-none rounded-sm border-0 bg-transparent p-0 text-left font-[inherit] text-[inherit] underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label={navigationLabel}
                            onClick={(event) => {
                              event.stopPropagation();
                              onRowClick(row.original);
                            }}
                          >
                            {content}
                          </button>
                        )
                      ) : (
                        content
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell
                colSpan={table.getVisibleLeafColumns().length}
                className="rl-table-empty h-36 text-center"
              >
                {emptyState ?? (
                  <div className="flex flex-col items-center gap-2 py-4">
                    <span className="rl-empty-state-icon [&_svg]:size-4">
                      <PackageOpen aria-hidden="true" />
                    </span>
                    <span className="font-medium text-foreground">{t("common.noData")}</span>
                    <span className="text-sm font-normal text-muted-foreground">
                      {t("common.tableEmptyHint")}
                    </span>
                  </div>
                )}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </ResponsiveDataViewport>
  );
}
