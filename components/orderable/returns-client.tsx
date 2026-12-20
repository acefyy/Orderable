"use client";

import { useMemo, useRef, useState } from "react";
import {
  RiAddLine,
  RiArrowGoBackLine,
  RiBox3Line,
  RiCheckLine,
  RiDeleteBinLine,
  RiExchangeLine,
  RiSearchLine,
  RiTruckLine,
} from "@remixicon/react";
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
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { Chip, type ChipColor } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Drawer, DrawerBody, DrawerFooter, DrawerHeader } from "@/components/base/drawer/drawer";
import { Input, InputBase } from "@/components/base/input/input";
import { AlertDialog, Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { Pagination } from "@/components/base/pagination/pagination";
import { Select, SelectItem } from "@/components/base/select/select";
import { Switch } from "@/components/base/switch/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { Textarea } from "@/components/base/textarea/textarea";
import { toast } from "@/components/base/toast/toast";
import { ChevronSortDown } from "@/components/foundations/icons/chevrons";
import { PageBreadcrumb } from "@/components/orderable/page-breadcrumb";
import type { Order, OrderReturn, Product, ReturnReason, ReturnStatus } from "@/lib/types";
import { cx } from "@/utils/cx";

const REASON_META: Record<ReturnReason, { label: string; color: ChipColor }> = {
  size_exchange: { label: "Size exchange", color: "blue" },
  damaged_item: { label: "Damaged item", color: "rose" },
  refused_cod: { label: "Refused COD", color: "orange" },
  wrong_item: { label: "Wrong item", color: "yellow" },
  other: { label: "Other", color: "neutral" },
};

const STATUS_META: Record<ReturnStatus, { label: string; color: ChipColor }> = {
  requested: { label: "Requested", color: "blue" },
  approved: { label: "Approved", color: "cyan" },
  received: { label: "Received", color: "yellow" },
  resolved: { label: "Resolved", color: "lime" },
  rejected: { label: "Rejected", color: "rose" },
};

const returnStatusFilters = [
  { id: "all", label: "All statuses" },
  { id: "requested", label: "Requested" },
  { id: "approved", label: "Approved" },
  { id: "received", label: "Received" },
  { id: "resolved", label: "Resolved" },
  { id: "rejected", label: "Rejected" },
] as const;

type ReturnStatusFilter = (typeof returnStatusFilters)[number]["id"];

const returnReasonFilters = [
  { id: "all", label: "All reasons" },
  { id: "size_exchange", label: "Size exchange" },
  { id: "damaged_item", label: "Damaged item" },
  { id: "refused_cod", label: "Refused COD" },
  { id: "wrong_item", label: "Wrong item" },
  { id: "other", label: "Other" },
] as const;

type ReturnReasonFilter = (typeof returnReasonFilters)[number]["id"];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatCurrency(amount: number) {
  return `PKR ${new Intl.NumberFormat("en-PK").format(amount)}`;
}

export function ReturnsClient({
  initialReturns,
  initialOrders = [],
  initialProducts = [],
  isDemo = false,
}: {
  initialReturns: OrderReturn[];
  initialOrders?: Order[];
  initialProducts?: Product[];
  isDemo?: boolean;
}) {
  const [returns, setReturns] = useState<OrderReturn[]>(initialReturns);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ReturnStatusFilter>("all");
  const [reasonFilter, setReasonFilter] = useState<ReturnReasonFilter>("all");
  const [sorting, setSorting] = useState<SortingState>([{ id: "createdAt", desc: true }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<OrderReturn | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyStatus, setBusyStatus] = useState<ReturnStatus | "save" | null>(null);
  const updateInFlightRef = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Create form state
  const [selectedOrderId, setSelectedOrderId] = useState<string>("manual");
  const [selectedProductId, setSelectedProductId] = useState<string>("none");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [variant, setVariant] = useState("");
  const [exchangeVariant, setExchangeVariant] = useState("");
  const [reason, setReason] = useState<ReturnReason>("size_exchange");
  const [restockItem, setRestockItem] = useState(true);
  const [refundAmount, setRefundAmount] = useState("");
  const [notes, setNotes] = useState("");

  // Drawer edit state
  const [drawerProductId, setDrawerProductId] = useState<string>("none");
  const [drawerExchangeVariant, setDrawerExchangeVariant] = useState("");
  const [drawerRestock, setDrawerRestock] = useState(true);
  const [drawerRefund, setDrawerRefund] = useState("");
  const [drawerNotes, setDrawerNotes] = useState("");

  const selectedReturn = useMemo(
    () => returns.find((item) => item.id === selectedId) ?? null,
    [returns, selectedId],
  );

  const openDrawer = (record: OrderReturn) => {
    setSelectedId(record.id);
    setDrawerProductId(record.productId ?? "none");
    setDrawerExchangeVariant(record.exchangeVariant ?? "");
    setDrawerRestock(record.restockItem);
    setDrawerRefund(record.refundAmount !== null ? String(record.refundAmount) : "");
    setDrawerNotes(record.notes ?? "");
  };

  const openCreateModal = () => {
    setSelectedOrderId("manual");
    setSelectedProductId("none");
    setCustomerName("");
    setCustomerPhone("");
    setItemName("");
    setQuantity("1");
    setVariant("");
    setExchangeVariant("");
    setReason("size_exchange");
    setRestockItem(true);
    setRefundAmount("");
    setNotes("");
    setFormError(null);
    setCreateOpen(true);
  };

  const handleSelectOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    if (orderId === "manual") return;
    const order = initialOrders.find((o) => o.id === orderId);
    if (!order) return;
    setCustomerName(order.customerName);
    setCustomerPhone(order.customerPhone === "Not provided" ? "" : order.customerPhone);
    const firstItem = order.items[0];
    if (firstItem) {
      setItemName(firstItem.itemName);
      setQuantity(String(firstItem.quantity));
      setVariant(firstItem.variant ?? "");
      if (firstItem.productId) {
        setSelectedProductId(firstItem.productId);
      } else {
        const matchedProduct = initialProducts.find(
          (p) => p.name.trim().toLowerCase() === firstItem.itemName.trim().toLowerCase(),
        );
        setSelectedProductId(matchedProduct ? matchedProduct.id : "none");
      }
    }
  };

  const stats = useMemo(() => {
    let openCount = 0;
    let exchangeCount = 0;
    let refusedCodCount = 0;
    let restockedUnits = 0;
    for (const item of returns) {
      if (item.status === "requested" || item.status === "approved" || item.status === "received") {
        openCount += 1;
      }
      if (item.reason === "size_exchange") exchangeCount += 1;
      if (item.reason === "refused_cod") refusedCodCount += 1;
      if (item.restockedAt) restockedUnits += item.quantity;
    }
    return { openCount, exchangeCount, refusedCodCount, restockedUnits };
  }, [returns]);

  const kpiStats: Stat[] = [
    {
      icon: RiArrowGoBackLine,
      label: "Open cases",
      value: String(stats.openCount),
      delta: `${returns.length} total`,
      deltaColor: "neutral",
      tone: "blue",
      caption: "Requested, approved, or received",
      hint: "Returns or exchanges still waiting to be resolved.",
    },
    {
      icon: RiExchangeLine,
      label: "Size exchanges",
      value: String(stats.exchangeCount),
      delta: "Post-delivery",
      deltaColor: "neutral",
      tone: "purple",
      caption: "Variant or size swaps",
      hint: "Requests where customers asked for another size or variant.",
    },
    {
      icon: RiTruckLine,
      label: "Refused COD",
      value: String(stats.refusedCodCount),
      delta: "Courier returns",
      deltaColor: stats.refusedCodCount > 0 ? "rose" : "neutral",
      tone: "orange",
      caption: "Uncollected COD parcels",
      hint: "Cash-on-delivery orders refused or returned by the courier.",
    },
    {
      icon: RiBox3Line,
      label: "Restocked units",
      value: String(stats.restockedUnits),
      delta: "Added to stock",
      deltaColor: "lime",
      tone: "emerald",
      caption: "Returned to inventory",
      hint: "Units added back to product stock after inspection.",
    },
  ];

  const statusCounts = useMemo(
    () =>
      returnStatusFilters.reduce<Record<ReturnStatusFilter, number>>(
        (counts, filter) => ({
          ...counts,
          [filter.id]:
            filter.id === "all"
              ? returns.length
              : returns.filter((item) => item.status === filter.id).length,
        }),
        { all: 0, requested: 0, approved: 0, received: 0, resolved: 0, rejected: 0 },
      ),
    [returns],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return returns.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (reasonFilter !== "all" && item.reason !== reasonFilter) return false;
      if (!normalized) return true;
      return `${item.customerName} ${item.customerPhone} ${item.itemName} ${item.variant ?? ""} ${item.exchangeVariant ?? ""} ${item.notes ?? ""}`
        .toLowerCase()
        .includes(normalized);
    });
  }, [returns, query, statusFilter, reasonFilter]);

  const columns = useMemo<ColumnDef<OrderReturn>[]>(
    () => [
      {
        accessorKey: "customerName",
        header: "Customer",
        cell: ({ row }) => (
          <div className="min-w-44">
            <span className="block truncate text-body-medium text-text-primary">{row.original.customerName}</span>
            <span className="block text-caption-1-regular text-text-tertiary" dir="ltr">
              {row.original.customerPhone}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "itemName",
        header: "Item",
        cell: ({ row }) => (
          <div className="min-w-48">
            <span className="block truncate text-body-2-medium text-text-primary">
              {row.original.quantity} × {row.original.itemName}
            </span>
            <span className="block truncate text-caption-1-regular text-text-tertiary">
              {row.original.variant || "Standard"}
              {row.original.exchangeVariant ? ` -> ${row.original.exchangeVariant}` : ""}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "reason",
        header: "Issue",
        enableSorting: false,
        cell: ({ row }) => {
          const meta = REASON_META[row.original.reason];
          return (
            <Chip variant="subtle" color={meta.color}>
              {meta.label}
            </Chip>
          );
        },
      },
      {
        accessorKey: "restockItem",
        header: "Stock",
        enableSorting: false,
        cell: ({ row }) => (
          <Chip
            variant="subtle"
            color={row.original.restockedAt ? "lime" : row.original.restockItem ? "blue" : "neutral"}
          >
            {row.original.restockedAt
              ? "Restocked"
              : row.original.restockItem
                ? "Add on receipt"
                : "Do not restock"}
          </Chip>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => {
          const meta = STATUS_META[row.original.status];
          return (
            <Chip variant="caption" color={meta.color}>
              {meta.label}
            </Chip>
          );
        },
      },
      {
        accessorKey: "createdAt",
        header: "Logged",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-body-2-regular text-text-secondary">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Action",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button size="small" variant="secondary" onClick={() => openDrawer(row.original)}>
              View
            </Button>
            <Button
              size="small"
              variant="ghost"
              iconOnly
              leadingIcon={RiDeleteBinLine}
              aria-label={`Delete return for ${row.original.customerName}`}
              onClick={() => setDeleteTarget(row.original)}
            />
          </div>
        ),
      },
    ],
    [],
  );

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: filtered,
    columns,
    getRowId: (row) => row.id,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const headers = table.getHeaderGroups()[0].headers;
  const rows = table.getRowModel().rows;
  const totalPages = table.getPageCount();
  const resetPage = () => setPagination((current) => ({ ...current, pageIndex: 0 }));

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !itemName.trim()) {
      setFormError("Customer name, phone, and item name are required.");
      return;
    }

    const parsedQty = Math.max(1, Number.parseInt(quantity, 10) || 1);
    const parsedRefund = refundAmount.trim() ? Math.max(0, Number.parseInt(refundAmount, 10) || 0) : null;
    const payload = {
      orderId: selectedOrderId === "manual" ? null : selectedOrderId,
      productId: selectedProductId === "none" ? null : selectedProductId,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      itemName: itemName.trim(),
      quantity: parsedQty,
      variant: variant.trim() || null,
      exchangeVariant: exchangeVariant.trim() || null,
      reason,
      restockItem,
      refundAmount: parsedRefund,
      notes: notes.trim() || null,
    };

    if (isDemo) {
      const now = new Date().toISOString();
      const created: OrderReturn = {
        id: `demo-ret-${Date.now()}`,
        orderId: payload.orderId,
        productId: payload.productId,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        itemName: payload.itemName,
        quantity: payload.quantity,
        variant: payload.variant,
        exchangeVariant: payload.exchangeVariant,
        reason: payload.reason,
        status: "requested",
        restockItem: payload.restockItem,
        restockedAt: null,
        refundAmount: payload.refundAmount,
        notes: payload.notes,
        createdAt: now,
        updatedAt: now,
      };
      setReturns((current) => [created, ...current]);
      setCreateOpen(false);
      toast.success("Return logged (demo)");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const response = await fetch("/api/returns", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => ({}))) as {
        returnItem?: OrderReturn;
        error?: string;
      };
      if (!response.ok || !body.returnItem) {
        setFormError(body.error ?? "Could not log return.");
        return;
      }
      setReturns((current) => [body.returnItem!, ...current]);
      setCreateOpen(false);
      toast.success("Return logged");
    } catch {
      setFormError("Network error while logging return.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateReturn = async (nextStatus?: ReturnStatus) => {
    if (!selectedReturn || updateInFlightRef.current) return;
    const parsedRefund = drawerRefund.trim() ? Math.max(0, Number.parseInt(drawerRefund, 10) || 0) : null;
    const nextProductId = drawerProductId === "none" ? null : drawerProductId;
    const payload = {
      status: nextStatus ?? selectedReturn.status,
      productId: nextProductId,
      ...(selectedReturn.reason === "size_exchange"
        ? { exchangeVariant: drawerExchangeVariant.trim() || null }
        : {}),
      restockItem: Boolean(nextProductId) && drawerRestock,
      refundAmount: parsedRefund,
      notes: drawerNotes.trim() || null,
    };

    if (isDemo) {
      const now = new Date().toISOString();
      const shouldRestockNow =
        !selectedReturn.restockedAt &&
        (payload.status === "received" || payload.status === "resolved") &&
        payload.restockItem &&
        Boolean(nextProductId);
      const updated: OrderReturn = {
        ...selectedReturn,
        ...payload,
        restockedAt: shouldRestockNow ? now : selectedReturn.restockedAt,
        updatedAt: now,
      };
      setReturns((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      toast.success(shouldRestockNow ? "Updated and restocked (demo)" : "Return updated (demo)");
      return;
    }

    updateInFlightRef.current = true;
    setBusyStatus(nextStatus ?? "save");
    try {
      const response = await fetch(`/api/returns/${encodeURIComponent(selectedReturn.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => ({}))) as {
        returnItem?: OrderReturn;
        error?: string;
      };
      if (!response.ok || !body.returnItem) {
        toast.error(body.error ?? "Could not update return.");
        return;
      }
      const updated = body.returnItem;
      setReturns((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      toast.success(
        !selectedReturn.restockedAt && updated.restockedAt
          ? "Updated and added back to product stock"
          : "Return updated",
      );
    } catch {
      toast.error("Network error while updating return.");
    } finally {
      updateInFlightRef.current = false;
      setBusyStatus(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    if (isDemo) {
      setReturns((current) => current.filter((item) => item.id !== deleteTarget.id));
      if (selectedId === deleteTarget.id) setSelectedId(null);
      setDeleteTarget(null);
      toast.success("Return deleted (demo)");
      return;
    }

    const response = await fetch(`/api/returns/${encodeURIComponent(deleteTarget.id)}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      toast.error("Could not delete return");
      throw new Error("Delete failed");
    }
    setReturns((current) => current.filter((item) => item.id !== deleteTarget.id));
    if (selectedId === deleteTarget.id) setSelectedId(null);
    setDeleteTarget(null);
    toast.success("Return deleted");
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      <PageBreadcrumb current="Returns & Exchanges" />
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-title-1-medium text-text-primary">Returns & Exchanges</h1>
          <p className="mt-1 max-w-2xl text-body-regular text-text-secondary">
            Manage size exchanges, damaged items, refused COD parcels, and restock returned items into your product inventory.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button leadingIcon={RiAddLine} onClick={openCreateModal}>
            Log return / exchange
          </Button>
        </div>
      </header>

      <StatCards variant="footer" columns={4} stats={kpiStats} />

      <section
        aria-label="Returns and exchanges table"
        className="flex w-full flex-col overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default"
      >
        <div className="flex w-full flex-col gap-3 border-b border-separator-border p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <p className="text-body-2-regular text-text-tertiary">Total results</p>
            <p className="text-body-medium text-text-primary">
              {filtered.length.toLocaleString()} {filtered.length === 1 ? "case" : "cases"}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <Select
              aria-label="Filter returns by reason"
              selectedKey={reasonFilter}
              onSelectionChange={(key) => {
                setReasonFilter(String(key) as ReturnReasonFilter);
                resetPage();
              }}
              className="w-full sm:w-44"
            >
              {returnReasonFilters.map((filter) => (
                <SelectItem key={filter.id} id={filter.id} textValue={filter.label}>
                  {filter.label}
                </SelectItem>
              ))}
            </Select>
            <Select
              aria-label="Filter returns by status"
              selectedKey={statusFilter}
              onSelectionChange={(key) => {
                setStatusFilter(String(key) as ReturnStatusFilter);
                resetPage();
              }}
              className="w-full sm:w-48"
            >
              {returnStatusFilters.map((filter) => (
                <SelectItem key={filter.id} id={filter.id} textValue={filter.label}>
                  {filter.label} ({statusCounts[filter.id]})
                </SelectItem>
              ))}
            </Select>
            <InputBase
              aria-label="Search returns and exchanges"
              placeholder="Search returns"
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

        <div className="overflow-x-auto">
          <Table aria-label="Returns and exchanges" size="md" className="min-w-[1020px]" containerClassName="w-full">
            <TableHeader>
              {headers.map((header) => {
                const id = header.column.id;
                const label = flexRender(header.column.columnDef.header, header.getContext());
                const canSort = header.column.getCanSort();
                return (
                  <TableColumn key={header.id} id={header.id} isRowHeader={id === "customerName"}>
                    {canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="flex cursor-pointer items-center gap-0.5"
                      >
                        {label}
                        <ChevronSortDown
                          className={cx(
                            "size-5",
                            header.column.getIsSorted() === "asc" && "rotate-180",
                            !header.column.getIsSorted() && "text-text-tertiary",
                          )}
                        />
                      </button>
                    ) : (
                      label
                    )}
                  </TableColumn>
                );
              })}
            </TableHeader>
            <TableBody
              renderEmptyState={() => (
                <div className="flex h-44 flex-col items-center justify-center gap-1 text-center">
                  <p className="text-body-medium text-text-secondary">
                    {returns.length === 0 ? "No returns or exchanges logged" : "No matching cases found"}
                  </p>
                  <p className="text-body-2-regular text-text-tertiary">
                    {returns.length === 0
                      ? "Log a size exchange, damaged item, or refused COD parcel to track it here."
                      : "Try adjusting your search or filters."}
                  </p>
                </div>
              )}
            >
              {rows.map((row) => (
                <TableRow key={row.id} id={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {totalPages > 1 && (
          <div className="border-t border-separator-border px-4 py-3 sm:px-5">
            <Pagination
              page={pagination.pageIndex + 1}
              totalPages={totalPages}
              onChange={(page) => table.setPageIndex(page - 1)}
            />
          </div>
        )}
      </section>

      <Drawer
        isOpen={selectedReturn !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
        placement="end"
        size="lg"
      >
        {selectedReturn && (
          <>
            <DrawerHeader
              title={selectedReturn.customerName}
              description={`${selectedReturn.customerPhone} · ${REASON_META[selectedReturn.reason].label}`}
            />
            <DrawerBody className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-4">
                <div>
                  <p className="text-body-medium text-text-primary">
                    {selectedReturn.quantity} × {selectedReturn.itemName}
                  </p>
                  <p className="mt-0.5 text-caption-1-regular text-text-secondary">
                    Original: {selectedReturn.variant || "Standard"}
                    {selectedReturn.exchangeVariant ? ` · Exchange to: ${selectedReturn.exchangeVariant}` : ""}
                  </p>
                </div>
                <Chip variant="caption" color={STATUS_META[selectedReturn.status].color}>
                  {STATUS_META[selectedReturn.status].label}
                </Chip>
              </div>

              {selectedReturn.reason === "size_exchange" && (
                <Input
                  label="Replacement size / variant"
                  value={drawerExchangeVariant}
                  onChange={setDrawerExchangeVariant}
                  placeholder="e.g. Sand · Large"
                />
              )}

              <Input
                label="Refund amount (PKR, optional)"
                type="number"
                inputMode="numeric"
                value={drawerRefund}
                onChange={setDrawerRefund}
                placeholder="e.g. 2400"
              />

              <Select
                label="Linked catalog product"
                selectedKey={drawerProductId}
                onSelectionChange={(key) => setDrawerProductId(String(key))}
                isDisabled={Boolean(selectedReturn.restockedAt)}
                className="w-full"
                triggerClassName="w-full justify-between"
              >
                <SelectItem id="none" textValue="No linked product">
                  No linked product
                </SelectItem>
                {initialProducts.map((product) => (
                  <SelectItem key={product.id} id={product.id} textValue={product.name}>
                    {product.name}
                    {product.stock !== null ? ` (${product.stock} in stock)` : ""}
                  </SelectItem>
                ))}
              </Select>

              <div className="rounded-2xl border border-border-button-default bg-background-secondary-default p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-body-medium text-text-primary">Add returned item back to stock</p>
                    <p className="mt-0.5 text-caption-1-regular text-text-secondary">
                      {selectedReturn.restockedAt
                        ? `Restocked ${selectedReturn.quantity} unit(s) on ${formatDate(selectedReturn.restockedAt)}.`
                        : drawerProductId === "none"
                          ? "Link a catalog product above to automatically update stock on receipt."
                          : drawerRestock
                            ? `When marked Received or Resolved, +${selectedReturn.quantity} will be added to product stock.`
                            : "Automatic restocking is off for this return."}
                    </p>
                  </div>
                  <Switch
                    aria-label="Add returned item back to stock"
                    isSelected={drawerProductId !== "none" && drawerRestock}
                    isDisabled={Boolean(selectedReturn.restockedAt) || drawerProductId === "none"}
                    onChange={setDrawerRestock}
                  />
                </div>
              </div>

              <Textarea
                label="Notes"
                value={drawerNotes}
                onChange={setDrawerNotes}
                placeholder="Condition of parcel, courier details, or customer instructions"
                rows={3}
              />

              {selectedReturn.refundAmount !== null && (
                <p className="text-caption-1-regular text-text-tertiary">
                  Logged refund: {formatCurrency(selectedReturn.refundAmount)}
                </p>
              )}
            </DrawerBody>
            <DrawerFooter>
              <div className="flex w-full flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {selectedReturn.status !== "rejected" && (
                    <Button
                      size="small"
                      variant="secondary"
                      disabled={busyStatus !== null}
                      onClick={() => void handleUpdateReturn("rejected")}
                    >
                      Reject
                    </Button>
                  )}
                  <Button
                    size="small"
                    variant="secondary"
                    disabled={busyStatus !== null}
                    onClick={() => void handleUpdateReturn()}
                  >
                    {busyStatus === "save" ? "Saving…" : "Save notes"}
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedReturn.status === "requested" && (
                    <Button
                      size="small"
                      variant="secondary"
                      disabled={busyStatus !== null}
                      onClick={() => void handleUpdateReturn("approved")}
                    >
                      Approve
                    </Button>
                  )}
                  {(selectedReturn.status === "requested" || selectedReturn.status === "approved") && (
                    <Button
                      size="small"
                      variant="secondary"
                      disabled={busyStatus !== null}
                      onClick={() => void handleUpdateReturn("received")}
                    >
                      Mark received
                    </Button>
                  )}
                  {selectedReturn.status !== "resolved" && (
                    <Button
                      size="small"
                      leadingIcon={RiCheckLine}
                      disabled={busyStatus !== null}
                      onClick={() => void handleUpdateReturn("resolved")}
                    >
                      {busyStatus === "resolved" ? "Updating…" : "Mark resolved"}
                    </Button>
                  )}
                </div>
              </div>
            </DrawerFooter>
          </>
        )}
      </Drawer>

      <Modal isOpen={createOpen} onOpenChange={setCreateOpen} size="md">
        <form onSubmit={(e) => void handleCreate(e)}>
          <ModalHeader
            title="Log return or exchange"
            description="Record a post-delivery issue and choose whether to return the item to product stock."
          />
          <ModalBody className="flex flex-col gap-4">
            {initialOrders.length > 0 && (
              <Select
                label="Link to order (optional)"
                selectedKey={selectedOrderId}
                onSelectionChange={(key) => handleSelectOrder(String(key))}
                className="w-full"
                triggerClassName="w-full justify-between"
              >
                <SelectItem key="manual" id="manual">
                  Enter details manually
                </SelectItem>
                {initialOrders.slice(0, 50).map((order) => (
                  <SelectItem key={order.id} id={order.id}>
                    {order.customerName} · {order.summary}
                  </SelectItem>
                ))}
              </Select>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Customer name"
                value={customerName}
                onChange={setCustomerName}
                placeholder="Ayesha Khan"
                isRequired
              />
              <Input
                label="Phone number"
                value={customerPhone}
                onChange={setCustomerPhone}
                placeholder="+92 300 1234567"
                inputDir="ltr"
                isRequired
              />
            </div>

            {initialProducts.length > 0 && (
              <Select
                label="Catalog product (for stock updates)"
                selectedKey={selectedProductId}
                onSelectionChange={(key) => {
                  const nextId = String(key);
                  setSelectedProductId(nextId);
                  if (nextId !== "none") {
                    const product = initialProducts.find((p) => p.id === nextId);
                    if (product && !itemName.trim()) {
                      setItemName(product.name);
                    }
                  }
                }}
                className="w-full"
                triggerClassName="w-full justify-between"
              >
                <SelectItem key="none" id="none">
                  Not linked to catalog
                </SelectItem>
                {initialProducts.map((product) => (
                  <SelectItem key={product.id} id={product.id}>
                    {product.name}
                    {product.stock !== null ? ` (${product.stock} in stock)` : ""}
                  </SelectItem>
                ))}
              </Select>
            )}

            <div className="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_84px_minmax(0,1fr)]">
              <Input
                label="Item"
                value={itemName}
                onChange={setItemName}
                placeholder="Linen kurta set"
                isRequired
              />
              <Input
                label="Qty"
                type="number"
                inputMode="numeric"
                value={quantity}
                onChange={setQuantity}
                isRequired
              />
              <Input
                label="Original variant"
                value={variant}
                onChange={setVariant}
                placeholder="Medium"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Issue type"
                selectedKey={reason}
                onSelectionChange={(key) => {
                  const nextReason = String(key) as ReturnReason;
                  setReason(nextReason);
                  if (nextReason === "damaged_item") setRestockItem(false);
                  else setRestockItem(true);
                }}
                className="w-full"
                triggerClassName="w-full justify-between"
              >
                <SelectItem key="size_exchange" id="size_exchange">
                  Size exchange
                </SelectItem>
                <SelectItem key="damaged_item" id="damaged_item">
                  Damaged item
                </SelectItem>
                <SelectItem key="refused_cod" id="refused_cod">
                  Refused COD parcel
                </SelectItem>
                <SelectItem key="wrong_item" id="wrong_item">
                  Wrong item sent
                </SelectItem>
                <SelectItem key="other" id="other">
                  Other
                </SelectItem>
              </Select>

              {reason === "size_exchange" ? (
                <Input
                  label="Requested size / variant"
                  value={exchangeVariant}
                  onChange={setExchangeVariant}
                  placeholder="e.g. Large"
                />
              ) : (
                <Input
                  label="Refund amount (PKR, optional)"
                  type="number"
                  inputMode="numeric"
                  value={refundAmount}
                  onChange={setRefundAmount}
                  placeholder="e.g. 2400"
                />
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default px-3.5 py-3">
              <div>
                <p className="text-body-2-medium text-text-primary">Return item to product stock</p>
                <p className="text-caption-1-regular text-text-tertiary">
                  Turn off for damaged or unsellable items.
                </p>
              </div>
              <Switch
                aria-label="Return item to product stock"
                isSelected={restockItem}
                onChange={setRestockItem}
              />
            </div>

            <Textarea
              label="Notes"
              value={notes}
              onChange={setNotes}
              placeholder="Optional courier or customer notes"
              rows={2}
            />

            {formError && (
              <p
                role="alert"
                className="rounded-xl bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary"
              >
                {formError}
              </p>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Log case"}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      <AlertDialog
        isOpen={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete return record?"
        description={
          deleteTarget
            ? `Remove the ${REASON_META[deleteTarget.reason].label.toLowerCase()} record for ${deleteTarget.customerName}.`
            : ""
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        onConfirm={handleDelete}
      />
    </div>
  );
}
