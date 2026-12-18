"use client";

import { useMemo, useState } from "react";
import { RiSearchLine } from "@remixicon/react";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import { Button } from "@/components/base/buttons/button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Chip } from "@/components/base/badges/chip";
import { InputBase } from "@/components/base/input/input";
import { Pagination } from "@/components/base/pagination/pagination";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { ChevronSortDown } from "@/components/foundations/icons/chevrons";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import type { TableSize } from "@/components/base/table/table";
import type { Order } from "@/lib/types";
import { cx } from "@/utils/cx";

const statusFilters = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "needs_information", label: "Needs information" },
  { id: "confirmed", label: "Confirmed" },
  { id: "rejected", label: "Rejected" },
] as const;

type StatusFilter = (typeof statusFilters)[number]["id"];

function statusColor(status: Order["status"]): "blue" | "yellow" | "cyan" | "rose" | "neutral" {
  if (status === "pending") return "blue";
  if (status === "needs_information") return "yellow";
  if (status === "confirmed") return "cyan";
  if (status === "rejected") return "rose";
  return "neutral";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function DataTable({ orders, onReview }: { orders: Order[]; onReview: (order: Order) => void }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "receivedAt", desc: true }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 8 });
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [size, setSize] = useState<TableSize>("md");

  const filteredOrders = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus = statusFilter === "all" || order.status === statusFilter;
      const searchText = `${order.customerName} ${order.customerPhone} ${order.summary}`.toLowerCase();
      return matchesStatus && searchText.includes(normalizedQuery);
    });
  }, [orders, query, statusFilter]);

  const columns = useMemo<ColumnDef<Order>[]>(
    () => [
      {
        accessorKey: "customerName",
        header: "Customer",
        cell: ({ row }) => (
          <div className="flex min-w-44 items-center gap-2">
            <Checkbox
              slot={null}
              aria-label={`Select ${row.original.customerName}`}
              isSelected={row.getIsSelected()}
              onChange={(value) => row.toggleSelected(!!value)}
            />
            <span className="min-w-0">
              <span className="block truncate text-body-medium text-text-primary">
                {row.original.customerName}
              </span>
              <span className="block text-caption-1-regular text-text-tertiary">
                {row.original.customerPhone}
              </span>
            </span>
          </div>
        ),
      },
      {
        accessorKey: "summary",
        header: "Order summary",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="block max-w-72 truncate text-body-2-regular text-text-secondary">
            {row.original.summary}
          </span>
        ),
      },
      {
        accessorKey: "paymentMethod",
        header: "Payment",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-body-2-regular text-text-secondary">
            {row.original.paymentMethod ?? " - "}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => (
          <Chip variant="caption" color={statusColor(row.original.status)}>
            {row.original.status === "needs_information"
              ? "Needs information"
              : row.original.status[0].toUpperCase() + row.original.status.slice(1)}
          </Chip>
        ),
      },
      {
        accessorKey: "confidence",
        header: "Confidence",
        cell: ({ row }) => (
          <span className="text-body-2-medium text-text-primary">
            {Math.round(row.original.confidence * 100)}%
          </span>
        ),
      },
      {
        accessorKey: "receivedAt",
        header: "Received",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-body-2-regular text-text-secondary">
            {formatDate(row.original.receivedAt)}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Action",
        enableSorting: false,
        cell: ({ row }) => (
          <Button size="small" variant="secondary" onClick={() => onReview(row.original)}>
            Review
          </Button>
        ),
      },
    ],
    [onReview],
  );

  // TanStack Table exposes mutable accessors that cannot be memoized by React Compiler.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: filteredOrders,
    columns,
    getRowId: (row) => row.id,
    state: { sorting, rowSelection, pagination },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    enableRowSelection: true,
  });

  const headers = table.getHeaderGroups()[0].headers;
  const rows = table.getRowModel().rows;
  const totalPages = table.getPageCount();

  return (
    <div className="flex w-full flex-col gap-4">
      <section
        aria-label="Order filters"
        className="flex w-full flex-col rounded-2xl border border-border-table pt-2"
      >
        <div className="flex w-full flex-col items-start gap-3 px-3 py-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-body-medium text-text-tertiary">Total results</p>
            <p className="text-body-medium text-text-primary">
              {filteredOrders.length.toLocaleString()} orders
            </p>
          </div>
          <InputBase
            aria-label="Search orders"
            placeholder="Search"
            leadingIcon={RiSearchLine}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPagination((current) => ({ ...current, pageIndex: 0 }));
            }}
            fieldClassName="min-w-[180px] rounded-full bg-background-secondary-default sm:w-[220px]"
            className="text-body-medium"
          />
        </div>
        <div
          className="mt-2 flex flex-wrap gap-1 border-t border-separator-border px-3 pt-2"
          role="tablist"
          aria-label="Filter orders by status"
        >
          {statusFilters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === filter.id}
              onClick={() => {
                setStatusFilter(filter.id);
                setPagination((current) => ({ ...current, pageIndex: 0 }));
              }}
              className={cx(
                "rounded-xl px-3 py-2 text-body-2-medium transition-colors",
                statusFilter === filter.id
                  ? "bg-accent-50 text-accent-700"
                  : "text-text-secondary hover:bg-background-secondary-hover",
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </section>
      <section
        aria-label="Orders data table"
        className="flex w-full flex-col overflow-hidden rounded-2xl border border-border-table"
      >
        <Table aria-label="Orders" size={size} className="min-w-[1060px]" containerClassName="w-full">
          <TableHeader>
            {headers.map((header) => (
              <TableColumn key={header.id} id={header.id} isRowHeader={header.column.id === "customerName"}>
                {header.column.getCanSort() ? (
                  <button
                    type="button"
                    aria-label={`Sort by ${String(header.column.columnDef.header)}`}
                    onClick={header.column.getToggleSortingHandler()}
                    className="flex cursor-pointer items-center gap-0.5 text-body-medium text-text-secondary"
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    <ChevronSortDown
                      className={cx(
                        "size-5 shrink-0 transition-transform",
                        header.column.getIsSorted() === "asc" && "rotate-180",
                        header.column.getIsSorted() ? "text-text-secondary" : "text-text-tertiary",
                      )}
                    />
                  </button>
                ) : (
                  flexRender(header.column.columnDef.header, header.getContext())
                )}
              </TableColumn>
            ))}
          </TableHeader>
          <TableBody
            renderEmptyState={() => (
              <div className="flex h-40 items-center justify-center text-body-medium text-text-tertiary">
                No orders match your filters.
              </div>
            )}
          >
            {rows.map((row) => (
              <TableRow
                key={row.id}
                id={row.id}
                className={row.getIsSelected() ? "bg-background-secondary-default" : undefined}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {totalPages > 1 && (
          <div className="border-t border-separator-border px-3 pt-3">
            <Pagination
              page={pagination.pageIndex + 1}
              totalPages={totalPages}
              onChange={(page) => table.setPageIndex(page - 1)}
            />
          </div>
        )}
      </section>
      <SegmentedControl
        aria-label="Table density"
        selectedKeys={new Set([size])}
        onSelectionChange={(keys) => {
          const next = [...keys][0];
          if (next) setSize(next as TableSize);
        }}
      >
        <SegmentedControlItem id="md">Normal</SegmentedControlItem>
        <SegmentedControlItem id="sm">Compact</SegmentedControlItem>
      </SegmentedControl>
    </div>
  );
}
