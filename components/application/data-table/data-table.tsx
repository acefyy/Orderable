"use client";

import { useMemo, useState } from "react";
import { RiCheckLine, RiCloseLine, RiSearchLine } from "@remixicon/react";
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
import { Counter } from "@/components/base/badges/counter";
import { InputBase } from "@/components/base/input/input";
import { AlertDialog } from "@/components/base/modal/modal";
import { Pagination } from "@/components/base/pagination/pagination";
import { Textarea } from "@/components/base/textarea/textarea";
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
import { OrderStatusChip } from "@/components/orderable/order-status-chip";
import type { Order, OrderStatus } from "@/lib/types";
import { cx } from "@/utils/cx";

const statusFilters = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "needs_information", label: "Needs information" },
  { id: "confirmed", label: "Confirmed" },
  { id: "rejected", label: "Rejected" },
] as const;

export type StatusFilter = (typeof statusFilters)[number]["id"];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function DataTable({
  orders,
  statusFilter,
  onStatusFilterChange,
  onReview,
  onBulkUpdate,
  bulkBusy = false,
}: {
  orders: Order[];
  statusFilter: StatusFilter;
  onStatusFilterChange: (next: StatusFilter) => void;
  onReview: (order: Order) => void;
  onBulkUpdate?: (orderIds: string[], status: OrderStatus, rejectionReason?: string) => Promise<void>;
  bulkBusy?: boolean;
}) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "receivedAt", desc: true }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const [size, setSize] = useState<TableSize>("md");
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: orders.length,
      pending: 0,
      needs_information: 0,
      confirmed: 0,
      rejected: 0,
    };
    for (const order of orders) {
      counts[order.status] += 1;
    }
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus = statusFilter === "all" || order.status === statusFilter;
      if (!matchesStatus) return false;
      if (!normalizedQuery) return true;
      const itemsText = order.items.map((item) => `${item.itemName} ${item.variant ?? ""}`).join(" ");
      const searchText =
        `${order.customerName} ${order.customerPhone} ${order.deliveryAddress ?? ""} ${order.summary} ${itemsText}`.toLowerCase();
      return searchText.includes(normalizedQuery);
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
          <div className="max-w-72">
            <span className="block truncate text-body-2-regular text-text-primary">
              {row.original.summary}
            </span>
            {row.original.deliveryAddress && (
              <span className="block truncate text-caption-1-regular text-text-tertiary">
                {row.original.deliveryAddress}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "paymentMethod",
        header: "Payment",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-body-2-regular text-text-secondary">
            {row.original.paymentMethod ?? "—"}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => <OrderStatusChip status={row.original.status} />,
      },
      {
        accessorKey: "confidence",
        header: "Confidence",
        cell: ({ row }) => (
          <span className="text-body-2-medium tabular-nums text-text-primary">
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
  const selectedIds = Object.keys(rowSelection).filter((id) => rowSelection[id]);

  const handleBulk = async (status: OrderStatus, reason?: string) => {
    if (!onBulkUpdate || selectedIds.length === 0) return;
    await onBulkUpdate(selectedIds, status, reason);
    setRowSelection({});
  };

  const confirmBulkReject = async () => {
    const reason = rejectReason.trim();
    await handleBulk("rejected", reason || undefined);
    setRejectReason("");
  };

  return (
    <div className="flex w-full flex-col gap-4">
      <section
        aria-label="Order filters"
        className="flex w-full flex-col rounded-2xl border border-border-table bg-background-primary-default pt-2"
      >
        <div className="flex w-full flex-col items-start gap-3 px-3 py-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-body-2-regular text-text-tertiary">Total results</p>
            <p className="text-body-medium text-text-primary">
              {filteredOrders.length.toLocaleString()} {filteredOrders.length === 1 ? "order" : "orders"}
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <InputBase
              aria-label="Search orders"
              placeholder="Search customer, phone, item…"
              leadingIcon={RiSearchLine}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPagination((current) => ({ ...current, pageIndex: 0 }));
              }}
              fieldClassName="min-w-[200px] flex-1 rounded-full bg-background-secondary-default sm:w-[260px]"
              className="text-body-medium"
            />
          </div>
        </div>
        <div
          className="mt-2 flex flex-wrap gap-1 border-t border-separator-border px-3 py-2"
          role="tablist"
          aria-label="Filter orders by status"
        >
          {statusFilters.map((filter) => {
            const active = statusFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  onStatusFilterChange(filter.id);
                  setPagination((current) => ({ ...current, pageIndex: 0 }));
                }}
                className={cx(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-body-2-medium transition-colors",
                  active
                    ? "bg-accent-50 text-accent-700"
                    : "text-text-secondary hover:bg-background-secondary-hover",
                )}
              >
                <span>{filter.label}</span>
                <Counter color={active ? "primary" : "neutral"}>{statusCounts[filter.id]}</Counter>
              </button>
            );
          })}
        </div>
      </section>

      {selectedIds.length > 0 && onBulkUpdate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent-200 bg-accent-50 px-4 py-2.5">
          <p className="text-body-2-medium text-accent-800">
            {selectedIds.length} {selectedIds.length === 1 ? "order" : "orders"} selected
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="small"
              leadingIcon={RiCheckLine}
              disabled={bulkBusy}
              onClick={() => void handleBulk("confirmed")}
            >
              Confirm selected
            </Button>
            <Button
              size="small"
              variant="secondary"
              leadingIcon={RiCloseLine}
              disabled={bulkBusy}
              onClick={() => setRejectDialogOpen(true)}
            >
              Reject selected
            </Button>
            <Button
              size="small"
              variant="ghost"
              disabled={bulkBusy}
              onClick={() => setRowSelection({})}
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      <section
        aria-label="Orders data table"
        className="flex w-full flex-col overflow-hidden rounded-2xl border border-border-table bg-background-primary-default"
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
              <div className="flex h-40 flex-col items-center justify-center gap-1 text-center">
                <p className="text-body-medium text-text-secondary">No orders found</p>
                <p className="text-body-2-regular text-text-tertiary">
                  {orders.length === 0
                    ? "Connect WhatsApp or add an order manually to get started."
                    : "Try adjusting your search query or status filter."}
                </p>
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
          <div className="border-t border-separator-border px-3 py-3">
            <Pagination
              page={pagination.pageIndex + 1}
              totalPages={totalPages}
              onChange={(page) => table.setPageIndex(page - 1)}
            />
          </div>
        )}
      </section>

      <div className="flex items-center justify-between gap-4">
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

      <AlertDialog
        isOpen={rejectDialogOpen}
        onOpenChange={(open) => {
          setRejectDialogOpen(open);
          if (!open) setRejectReason("");
        }}
        title={`Reject ${selectedIds.length} ${selectedIds.length === 1 ? "order" : "orders"}?`}
        description="Rejected orders leave the pending queue. You can add an optional reason for your records."
        confirmLabel="Reject selected"
        pendingLabel="Rejecting…"
        onConfirm={confirmBulkReject}
      >
        <Textarea
          label="Rejection reason (optional)"
          placeholder="e.g. Price inquiry only, out of stock, customer cancelled"
          value={rejectReason}
          onChange={setRejectReason}
          rows={2}
        />
      </AlertDialog>
    </div>
  );
}
