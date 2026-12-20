"use client";

import { useMemo, useState } from "react";
import { RiMapPin2Line, RiPhoneLine, RiSearchLine, RiShoppingBag3Line } from "@remixicon/react";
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
import { Drawer, DrawerBody, DrawerHeader } from "@/components/base/drawer/drawer";
import { InputBase } from "@/components/base/input/input";
import { Pagination } from "@/components/base/pagination/pagination";
import { Select, SelectItem } from "@/components/base/select/select";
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
import { PageBreadcrumb } from "@/components/orderable/page-breadcrumb";
import type { Order } from "@/lib/types";
import { cx } from "@/utils/cx";

interface CustomerSummary {
  key: string;
  name: string;
  phone: string;
  latestAddress: string | null;
  totalOrders: number;
  confirmedOrders: number;
  latestOrderAt: string;
  latestOrder: Order;
  orders: Order[];
}

const customerStatusFilters = [
  { id: "all", label: "All statuses" },
  { id: "pending", label: "Pending" },
  { id: "needs_information", label: "Needs information" },
  { id: "confirmed", label: "Confirmed" },
  { id: "rejected", label: "Rejected" },
] as const;

type CustomerStatusFilter = (typeof customerStatusFilters)[number]["id"];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function CustomersClient({ initialOrders }: { initialOrders: Order[] }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<CustomerStatusFilter>("all");
  const [sorting, setSorting] = useState<SortingState>([{ id: "latestOrderAt", desc: true }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const customers = useMemo<CustomerSummary[]>(() => {
    const map = new Map<string, CustomerSummary>();

    const sortedOrders = [...initialOrders].sort(
      (a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime(),
    );

    for (const order of sortedOrders) {
      const phoneDigits = order.customerPhone.replace(/\D/g, "");
      const key =
        phoneDigits.length >= 8
          ? `phone:${phoneDigits}`
          : order.customerPhone.trim() || order.customerName.trim().toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          name: order.customerName,
          phone: order.customerPhone,
          latestAddress: order.deliveryAddress,
          totalOrders: 1,
          confirmedOrders: order.status === "confirmed" ? 1 : 0,
          latestOrderAt: order.receivedAt,
          latestOrder: order,
          orders: [order],
        });
      } else {
        existing.totalOrders += 1;
        if (order.status === "confirmed") existing.confirmedOrders += 1;
        if (!existing.latestAddress && order.deliveryAddress) {
          existing.latestAddress = order.deliveryAddress;
        }
        existing.orders.push(order);
      }
    }

    return [...map.values()];
  }, [initialOrders]);

  const statusCounts = useMemo(
    () =>
      customerStatusFilters.reduce<Record<CustomerStatusFilter, number>>(
        (counts, filter) => ({
          ...counts,
          [filter.id]:
            filter.id === "all"
              ? customers.length
              : customers.filter((customer) => customer.latestOrder.status === filter.id).length,
        }),
        { all: 0, pending: 0, needs_information: 0, confirmed: 0, rejected: 0 },
      ),
    [customers],
  );

  const filteredCustomers = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return customers.filter((customer) => {
      if (statusFilter !== "all" && customer.latestOrder.status !== statusFilter) return false;
      if (!normalized) return true;
      return `${customer.name} ${customer.phone} ${customer.latestAddress ?? ""}`
        .toLowerCase()
        .includes(normalized);
    });
  }, [customers, query, statusFilter]);

  const columns = useMemo<ColumnDef<CustomerSummary>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Customer",
        cell: ({ row }) => (
          <div className="min-w-48">
            <span className="block truncate text-body-medium text-text-primary">{row.original.name}</span>
            <span className="block text-caption-1-regular text-text-tertiary" dir="ltr">
              {row.original.phone}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "latestAddress",
        header: "Delivery address",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="block max-w-80 truncate text-body-2-regular text-text-secondary">
            {row.original.latestAddress || "No delivery address on file"}
          </span>
        ),
      },
      {
        accessorKey: "totalOrders",
        header: "Orders",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-body-2-medium tabular-nums text-text-primary">
            {row.original.totalOrders} ({row.original.confirmedOrders} confirmed)
          </span>
        ),
      },
      {
        id: "status",
        accessorFn: (row) => row.latestOrder.status,
        header: "Latest status",
        enableSorting: false,
        cell: ({ row }) => <OrderStatusChip status={row.original.latestOrder.status} />,
      },
      {
        accessorKey: "latestOrderAt",
        header: "Last order",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-body-2-regular text-text-secondary">
            {formatDate(row.original.latestOrderAt)}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Action",
        enableSorting: false,
        cell: ({ row }) => (
          <Button size="small" variant="secondary" onClick={() => setSelectedKey(row.original.key)}>
            View
          </Button>
        ),
      },
    ],
    [],
  );

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: filteredCustomers,
    columns,
    getRowId: (row) => row.key,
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

  const selectedCustomer = useMemo(
    () => customers.find((customer) => customer.key === selectedKey) ?? null,
    [customers, selectedKey],
  );

  return (
    <div className="flex flex-col gap-6 pb-8">
      <PageBreadcrumb current="Customers" />
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-title-1-medium text-text-primary">Customers</h1>
          <p className="mt-1 max-w-xl text-body-regular text-text-secondary">
            Every customer who has placed an order, with their delivery details and order history.
          </p>
        </div>
      </header>

      <section
        aria-label="Customers data table"
        className="flex w-full flex-col overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default"
      >
        <div className="flex w-full flex-col gap-3 border-b border-separator-border p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <p className="text-body-2-regular text-text-tertiary">Total results</p>
            <p className="text-body-medium text-text-primary">
              {filteredCustomers.length.toLocaleString()} {filteredCustomers.length === 1 ? "customer" : "customers"}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <Select
              aria-label="Filter customers by latest order status"
              selectedKey={statusFilter}
              onSelectionChange={(key) => {
                setStatusFilter(String(key) as CustomerStatusFilter);
                resetPage();
              }}
              className="w-full sm:w-48"
            >
              {customerStatusFilters.map((filter) => (
                <SelectItem key={filter.id} id={filter.id} textValue={filter.label}>
                  {filter.label} ({statusCounts[filter.id]})
                </SelectItem>
              ))}
            </Select>
            <InputBase
              aria-label="Search customers"
              placeholder="Search customers"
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
          <Table aria-label="Customers" size="md" className="min-w-[960px]" containerClassName="w-full">
            <TableHeader>
              {headers.map((header) => {
                const id = header.column.id;
                const label = flexRender(header.column.columnDef.header, header.getContext());
                const canSort = header.column.getCanSort();
                return (
                  <TableColumn key={header.id} id={header.id} isRowHeader={id === "name"}>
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
                <div className="flex h-40 flex-col items-center justify-center gap-1 text-center">
                  <p className="text-body-medium text-text-secondary">No customers found</p>
                  <p className="text-body-2-regular text-text-tertiary">
                    {customers.length === 0
                      ? "Customers appear here automatically as orders are detected or added."
                      : "Try adjusting your search or status filter."}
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
        isOpen={selectedCustomer !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedKey(null);
        }}
        placement="end"
        size="lg"
      >
        {selectedCustomer && (
          <>
            <DrawerHeader title={selectedCustomer.name} description={selectedCustomer.phone} />
            <DrawerBody className="flex flex-col gap-5">
              <div className="grid gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-4 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <RiPhoneLine className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                  <div>
                    <p className="text-caption-1-regular text-text-tertiary">Phone</p>
                    <p className="text-body-2-medium text-text-primary" dir="ltr">
                      {selectedCustomer.phone}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <RiShoppingBag3Line className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                  <div>
                    <p className="text-caption-1-regular text-text-tertiary">Orders</p>
                    <p className="text-body-2-medium text-text-primary">
                      {selectedCustomer.totalOrders} total · {selectedCustomer.confirmedOrders} confirmed
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 sm:col-span-2">
                  <RiMapPin2Line className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                  <div>
                    <p className="text-caption-1-regular text-text-tertiary">Latest delivery address</p>
                    <p className="text-body-2-regular text-text-primary">
                      {selectedCustomer.latestAddress || "No delivery address provided"}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-body-medium text-text-primary">Order history</h3>
                <div className="flex flex-col gap-3">
                  {selectedCustomer.orders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-border-button-default bg-background-primary-default p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-caption-1-regular text-text-tertiary">
                          {formatDate(order.receivedAt)}
                        </span>
                        <OrderStatusChip status={order.status} />
                      </div>
                      <p className="mt-2 text-body-2-medium text-text-primary">{order.summary}</p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption-1-regular text-text-secondary">
                        {order.items.map((item) => (
                          <span key={item.id}>
                            {item.quantity} × {item.itemName}
                            {item.variant ? ` (${item.variant})` : ""}
                          </span>
                        ))}
                      </div>
                      {order.paymentMethod && (
                        <p className="mt-2 text-caption-2-regular text-text-tertiary">
                          Payment · {order.paymentMethod}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </DrawerBody>
          </>
        )}
      </Drawer>
    </div>
  );
}
