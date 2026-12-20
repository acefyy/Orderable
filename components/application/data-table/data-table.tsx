"use client";

import { useMemo, useState } from "react";
import { RiChat3Line, RiCheckLine, RiCloseLine, RiSearchLine } from "@remixicon/react";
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
import { AlertDialog } from "@/components/base/modal/modal";
import { InputBase } from "@/components/base/input/input";
import { Pagination } from "@/components/base/pagination/pagination";
import { Select, SelectItem } from "@/components/base/select/select";
import { Textarea } from "@/components/base/textarea/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { ChevronSortDown } from "@/components/foundations/icons/chevrons";
import { OrderStatusChip } from "@/components/orderable/order-status-chip";
import type { Order, OrderStatus } from "@/lib/types";
import { cx } from "@/utils/cx";

const statusFilters = [
  { id: "all", label: "All statuses" },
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
  onOpenChat,
  onBulkUpdate,
  bulkBusy = false,
}: {
  orders: Order[];
  statusFilter: StatusFilter;
  onStatusFilterChange: (next: StatusFilter) => void;
  onReview: (order: Order) => void;
  onOpenChat?: (order: Order) => void;
  onBulkUpdate?: (orderIds: string[], status: OrderStatus, rejectionReason?: string) => Promise<void>;
  bulkBusy?: boolean;
}) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "receivedAt", desc: true }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  const filteredOrders = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "all" && order.status !== statusFilter) return false;
      if (!normalizedQuery) return true;
      const itemsText = order.items.map((item) => `${item.itemName} ${item.variant ?? ""}`).join(" ");
      return `${order.customerName} ${order.customerPhone} ${order.deliveryAddress ?? ""} ${order.summary} ${itemsText}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [orders, query, statusFilter]);

  const columns = useMemo<ColumnDef<Order>[]>(
    () => [
      {
        accessorKey: "customerName",
        header: "Customer",
        cell: ({ row }) => (
          <div className="flex min-w-48 items-center gap-2">
            <Checkbox
              slot={null}
              aria-label={`Select ${row.original.customerName}`}
              isSelected={row.getIsSelected()}
              onChange={(value) => row.toggleSelected(!!value)}
            />
            <span className="min-w-0">
              <span className="block truncate text-body-medium text-text-primary">{row.original.customerName}</span>
              <span className="block text-caption-1-regular text-text-tertiary">{row.original.customerPhone}</span>
            </span>
          </div>
        ),
      },
      {
        accessorKey: "summary",
        header: "Order summary",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="max-w-80">
            <span className="block truncate text-body-2-regular text-text-primary">{row.original.summary}</span>
            {row.original.deliveryAddress && (
              <span className="block truncate text-caption-1-regular text-text-tertiary">{row.original.deliveryAddress}</span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "paymentMethod",
        header: "Payment",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-body-2-regular text-text-secondary">{row.original.paymentMethod ?? "-"}</span>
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
          <div className="flex items-center gap-1.5">
            {onOpenChat && (
              <Button
                size="small"
                variant="ghost"
                iconOnly
                leadingIcon={RiChat3Line}
                aria-label={`View chat for ${row.original.customerName}`}
                onClick={() => onOpenChat(row.original)}
              />
            )}
            <Button size="small" variant="secondary" onClick={() => onReview(row.original)}>
              Review
            </Button>
          </div>
        ),
      },
    ],
    [onOpenChat, onReview],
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
  const orderIdSet = useMemo(() => new Set(orders.map((order) => order.id)), [orders]);
  const selectedIds = Object.keys(rowSelection).filter((id) => rowSelection[id] && orderIdSet.has(id));
  const statusCounts = useMemo(
    () =>
      statusFilters.reduce<Record<StatusFilter, number>>(
        (counts, filter) => ({
          ...counts,
          [filter.id]: filter.id === "all" ? orders.length : orders.filter((order) => order.status === filter.id).length,
        }),
        { all: 0, pending: 0, needs_information: 0, confirmed: 0, rejected: 0 },
      ),
    [orders],
  );

  const resetPage = () => setPagination((current) => ({ ...current, pageIndex: 0 }));

  const handleBulk = async (status: OrderStatus, reason?: string) => {
    if (!onBulkUpdate || selectedIds.length === 0) return;
    await onBulkUpdate(selectedIds, status, reason);
    setRowSelection({});
  };

  const confirmBulkReject = async () => {
    await handleBulk("rejected", rejectReason.trim() || undefined);
    setRejectReason("");
  };

  return (
    <div className="flex w-full flex-col">
      <section
        aria-busy={bulkBusy || undefined}
        aria-label="Orders data table"
        className="flex w-full flex-col overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default"
      >
        <div className="flex w-full flex-col gap-3 border-b border-separator-border p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <p className="text-body-2-regular text-text-tertiary">Total results</p>
            <p className="text-body-medium text-text-primary">
              {filteredOrders.length.toLocaleString()} {filteredOrders.length === 1 ? "order" : "orders"}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <Select
              aria-label="Filter orders by status"
              selectedKey={statusFilter}
              onSelectionChange={(key) => {
                onStatusFilterChange(String(key) as StatusFilter);
                resetPage();
              }}
              className="w-full sm:w-48"
            >
              {statusFilters.map((filter) => (
                <SelectItem key={filter.id} id={filter.id} textValue={filter.label}>
                  {filter.label} ({statusCounts[filter.id]})
                </SelectItem>
              ))}
            </Select>
            <InputBase
              aria-label="Search orders"
              placeholder="Search orders"
              leadingIcon={RiSearchLine}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                resetPage();
              }}
              fieldClassName="w-full rounded-full bg-background-secondary-default sm:w-64"
              className="text-body-medium"
            />
          </div>
        </div>

        {selectedIds.length > 0 && onBulkUpdate && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-separator-border bg-status-blue-background px-4 py-3 sm:px-5">
            <p className="text-body-2-medium text-status-blue-text">
              {selectedIds.length} {selectedIds.length === 1 ? "order" : "orders"} selected
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="small" leadingIcon={RiCheckLine} disabled={bulkBusy} onClick={() => void handleBulk("confirmed")}>
                Confirm selected
              </Button>
              <Button size="small" variant="secondary" leadingIcon={RiCloseLine} disabled={bulkBusy} onClick={() => setRejectDialogOpen(true)}>
                Reject selected
              </Button>
              <Button size="small" variant="ghost" disabled={bulkBusy} onClick={() => setRowSelection({})}>
                Clear
              </Button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <Table aria-label="Orders" size="md" className="min-w-[1080px]" containerClassName="w-full">
            <TableHeader>
              {headers.map((header) => {
                const id = header.column.id;
                const label = flexRender(header.column.columnDef.header, header.getContext());
                const canSort = header.column.getCanSort();
                return (
                  <TableColumn key={header.id} id={header.id} isRowHeader={id === "customerName"}>
                    {id === "customerName" ? (
                      <div className="flex items-center gap-2">
                        <Checkbox
                          slot={null}
                          aria-label="Select all visible orders"
                          isSelected={table.getIsAllPageRowsSelected()}
                          isIndeterminate={table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()}
                          onChange={(value) => table.toggleAllPageRowsSelected(!!value)}
                        />
                        {canSort ? (
                          <button type="button" onClick={header.column.getToggleSortingHandler()} className="flex cursor-pointer items-center gap-0.5">
                            {label}
                            <ChevronSortDown className={cx("size-5", header.column.getIsSorted() === "asc" && "rotate-180", !header.column.getIsSorted() && "text-text-tertiary")} />
                          </button>
                        ) : label}
                      </div>
                    ) : canSort ? (
                      <button type="button" onClick={header.column.getToggleSortingHandler()} className="flex cursor-pointer items-center gap-0.5">
                        {label}
                        <ChevronSortDown className={cx("size-5", header.column.getIsSorted() === "asc" && "rotate-180", !header.column.getIsSorted() && "text-text-tertiary")} />
                      </button>
                    ) : label}
                  </TableColumn>
                );
              })}
            </TableHeader>
            <TableBody
              renderEmptyState={() => (
                <div className="flex h-40 flex-col items-center justify-center gap-1 text-center">
                  <p className="text-body-medium text-text-secondary">No orders found</p>
                  <p className="text-body-2-regular text-text-tertiary">
                    {orders.length === 0 ? "Connect WhatsApp or add an order manually to get started." : "Try adjusting your search or status filter."}
                  </p>
                </div>
              )}
            >
              {rows.map((row) => (
                <TableRow key={row.id} id={row.id} className={row.getIsSelected() ? "bg-background-secondary-default" : undefined}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {totalPages > 1 && (
          <div className="border-t border-separator-border px-4 py-3 sm:px-5">
            <Pagination page={pagination.pageIndex + 1} totalPages={totalPages} onChange={(page) => table.setPageIndex(page - 1)} />
          </div>
        )}
      </section>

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
