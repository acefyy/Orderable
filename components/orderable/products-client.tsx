"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RiAddLine,
  RiBox3Line,
  RiCheckLine,
  RiDeleteBinLine,
  RiEditLine,
  RiSearchLine,
  RiShoppingBag3Line,
  RiWallet3Line,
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
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Drawer, DrawerBody, DrawerHeader } from "@/components/base/drawer/drawer";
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
import { OrderStatusChip } from "@/components/orderable/order-status-chip";
import { PageBreadcrumb } from "@/components/orderable/page-breadcrumb";
import { computeProductsWithStats } from "@/lib/products-stats";
import type { Order, Product, ProductWithStats } from "@/lib/types";
import { cx } from "@/utils/cx";

const productStatusFilters = [
  { id: "all", label: "All statuses" },
  { id: "active", label: "Active" },
  { id: "paused", label: "Paused" },
] as const;

type ProductStatusFilter = (typeof productStatusFilters)[number]["id"];

function formatCurrency(amount: number) {
  return `PKR ${new Intl.NumberFormat("en-PK").format(amount)}`;
}

export function ProductsClient({
  initialProducts,
  initialOrders = [],
  isDemo = false,
}: {
  initialProducts: ProductWithStats[];
  initialOrders?: Order[];
  isDemo?: boolean;
}) {
  const [products, setProducts] = useState<ProductWithStats[]>(initialProducts);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>("all");
  const [sorting, setSorting] = useState<SortingState>([{ id: "name", desc: false }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductWithStats | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductWithStats | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [variantsInput, setVariantsInput] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  const openCreateModal = () => {
    setEditingProduct(null);
    setName("");
    setSku("");
    setCategory("");
    setPrice("");
    setStock("");
    setVariantsInput("");
    setDescription("");
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (product: ProductWithStats) => {
    setEditingProduct(product);
    setName(product.name);
    setSku(product.sku ?? "");
    setCategory(product.category ?? "");
    setPrice(product.price !== null ? String(product.price) : "");
    setStock(product.stock !== null ? String(product.stock) : "");
    setVariantsInput(product.variants.join(", "));
    setDescription(product.description ?? "");
    setIsActive(product.isActive);
    setFormError(null);
    setModalOpen(true);
  };

  const statusCounts = useMemo(
    () => ({
      all: products.length,
      active: products.filter((product) => product.isActive).length,
      paused: products.filter((product) => !product.isActive).length,
    }),
    [products],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return products.filter((product) => {
      if (statusFilter === "active" && !product.isActive) return false;
      if (statusFilter === "paused" && product.isActive) return false;
      if (!normalized) return true;
      return `${product.name} ${product.sku ?? ""} ${product.category ?? ""} ${product.variants.join(" ")}`
        .toLowerCase()
        .includes(normalized);
    });
  }, [products, query, statusFilter]);

  const columns = useMemo<ColumnDef<ProductWithStats>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Product",
        cell: ({ row }) => (
          <div className="min-w-48">
            <span className="block truncate text-body-medium text-text-primary">{row.original.name}</span>
            <span className="block text-caption-1-regular text-text-tertiary">
              {row.original.sku ? `SKU ${row.original.sku}` : row.original.category ?? "No SKU"}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "price",
        header: "Price",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-body-2-regular tabular-nums text-text-secondary">
            {row.original.price !== null ? formatCurrency(row.original.price) : "Not set"}
          </span>
        ),
      },
      {
        accessorKey: "stock",
        header: "Stock",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-body-2-regular tabular-nums text-text-secondary">
            {row.original.stock !== null ? `${row.original.stock} in stock` : "Untracked"}
          </span>
        ),
      },
      {
        accessorKey: "isActive",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => (
          <Chip variant="subtle" color={row.original.isActive ? "lime" : "neutral"}>
            {row.original.isActive ? "Active" : "Paused"}
          </Chip>
        ),
      },
      {
        accessorKey: "totalUnitsOrdered",
        header: "Units ordered",
        cell: ({ row }) => (
          <div className="whitespace-nowrap">
            <span className="block text-body-2-medium tabular-nums text-text-primary">
              {row.original.totalUnitsOrdered} {row.original.totalUnitsOrdered === 1 ? "unit" : "units"}
            </span>
            <span className="block text-caption-2-regular tabular-nums text-text-tertiary">
              {row.original.price !== null ? formatCurrency(row.original.revenue) : `${row.original.orderCount} orders`}
            </span>
          </div>
        ),
      },
      {
        id: "actions",
        header: "Action",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button size="small" variant="secondary" onClick={() => setSelectedId(row.original.id)}>
              View
            </Button>
            <Button
              size="small"
              variant="ghost"
              iconOnly
              leadingIcon={RiEditLine}
              aria-label={`Edit ${row.original.name}`}
              onClick={() => openEditModal(row.original)}
            />
            <Button
              size="small"
              variant="ghost"
              iconOnly
              leadingIcon={RiDeleteBinLine}
              aria-label={`Delete ${row.original.name}`}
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

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedId) ?? null,
    [products, selectedId],
  );

  const refreshData = useCallback(async () => {
    if (isDemo) return;
    try {
      const [productsRes, ordersRes] = await Promise.all([
        fetch("/api/products", { cache: "no-store" }),
        fetch("/api/orders", { cache: "no-store" }),
      ]);
      if (productsRes.ok) {
        const productsBody = (await productsRes.json()) as { products?: ProductWithStats[] };
        if (productsBody.products) setProducts(productsBody.products);
      }
      if (ordersRes.ok) {
        const ordersBody = (await ordersRes.json()) as { orders?: Order[] };
        if (ordersBody.orders) setOrders(ordersBody.orders);
      }
    } catch {
      // ignore transient poll failures
    }
  }, [isDemo]);

  useEffect(() => {
    if (isDemo) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshData();
      }
    }, 15_000);
    const onFocus = () => {
      void refreshData();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [isDemo, refreshData]);

  const selectedProductOrders = useMemo(() => {
    if (!selectedProduct) return [];
    const normalizedName = selectedProduct.name.trim().toLowerCase();
    return orders.filter((order) =>
      order.items.some(
        (item) =>
          (item.productId && item.productId === selectedProduct.id) ||
          item.itemName.trim().toLowerCase() === normalizedName,
      ),
    );
  }, [orders, selectedProduct]);

  const totals = useMemo(() => {
    let activeCount = 0;
    let totalUnits = 0;
    let confirmedUnits = 0;
    let totalRevenue = 0;
    for (const p of products) {
      if (p.isActive) activeCount += 1;
      totalUnits += p.totalUnitsOrdered;
      confirmedUnits += p.confirmedUnits;
      totalRevenue += p.revenue;
    }
    return { activeCount, totalUnits, confirmedUnits, totalRevenue };
  }, [products]);

  const kpiStats: Stat[] = [
    {
      icon: RiBox3Line,
      label: "Total products",
      value: String(products.length),
      delta: `${totals.activeCount} active`,
      deltaColor: "neutral",
      tone: "blue",
      caption: "Items in your catalog",
      hint: "Products available to select in orders.",
    },
    {
      icon: RiShoppingBag3Line,
      label: "Units ordered",
      value: String(totals.totalUnits),
      delta: "Across active orders",
      deltaColor: "neutral",
      tone: "purple",
      caption: "Excludes rejected orders",
      hint: "Total units ordered across WhatsApp and manual orders.",
    },
    {
      icon: RiCheckLine,
      label: "Confirmed units",
      value: String(totals.confirmedUnits),
      delta: "Fulfillment ready",
      deltaColor: "lime",
      tone: "emerald",
      caption: "From confirmed orders",
      hint: "Units belonging to confirmed orders.",
    },
    {
      icon: RiWallet3Line,
      label: "Catalog revenue",
      value: formatCurrency(totals.totalRevenue),
      delta: "Estimated",
      deltaColor: "lime",
      tone: "orange",
      caption: "Price × units ordered",
      hint: "Calculated from products with a unit price set.",
    },
  ];

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("Product name is required.");
      return;
    }

    const parsedPrice = price.trim() ? Math.max(0, Number.parseInt(price, 10) || 0) : null;
    const parsedStock = stock.trim() ? Math.max(0, Number.parseInt(stock, 10) || 0) : null;
    const parsedVariants = variantsInput
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);

    const payload = {
      name: trimmedName,
      sku: sku.trim() || null,
      category: category.trim() || null,
      price: parsedPrice,
      stock: parsedStock,
      variants: parsedVariants,
      description: description.trim() || null,
      isActive,
    };

    if (isDemo) {
      const now = new Date().toISOString();
      if (editingProduct) {
        const updatedBase: Product = {
          ...editingProduct,
          ...payload,
          updatedAt: now,
        };
        const [recomputed] = computeProductsWithStats([updatedBase], initialOrders);
        setProducts((current) =>
          current.map((item) => (item.id === editingProduct.id ? recomputed : item)),
        );
        toast.success("Product updated (demo)");
      } else {
        const createdBase: Product = {
          id: `demo-prod-${Date.now()}`,
          ...payload,
          createdAt: now,
          updatedAt: now,
        };
        const [recomputed] = computeProductsWithStats([createdBase], initialOrders);
        setProducts((current) => [recomputed, ...current]);
        toast.success("Product added (demo)");
      }
      setModalOpen(false);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const url = editingProduct ? `/api/products/${encodeURIComponent(editingProduct.id)}` : "/api/products";
      const method = editingProduct ? "PATCH" : "POST";
      const response = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => ({}))) as { product?: Product; error?: string };
      if (!response.ok || !body.product) {
        setFormError(body.error ?? "Could not save product.");
        return;
      }

      const [recomputed] = computeProductsWithStats([body.product], orders);
      if (editingProduct) {
        setProducts((current) =>
          current.map((item) => (item.id === editingProduct.id ? recomputed : item)),
        );
        toast.success("Product updated");
      } else {
        setProducts((current) => [recomputed, ...current]);
        toast.success("Product added");
      }
      setModalOpen(false);
    } catch {
      setFormError("Network error while saving product.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    if (isDemo) {
      setProducts((current) => current.filter((p) => p.id !== deleteTarget.id));
      if (selectedId === deleteTarget.id) setSelectedId(null);
      setDeleteTarget(null);
      toast.success("Product deleted (demo)");
      return;
    }

    const response = await fetch(`/api/products/${encodeURIComponent(deleteTarget.id)}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      toast.error("Could not delete product");
      throw new Error("Delete failed");
    }
    setProducts((current) => current.filter((p) => p.id !== deleteTarget.id));
    if (selectedId === deleteTarget.id) setSelectedId(null);
    setDeleteTarget(null);
    toast.success("Product deleted");
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      <PageBreadcrumb current="Products" />
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-title-1-medium text-text-primary">Products</h1>
          <p className="mt-1 max-w-xl text-body-regular text-text-secondary">
            Manage your product catalog, variants, pricing, and live order performance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button leadingIcon={RiAddLine} onClick={openCreateModal}>
            Add product
          </Button>
        </div>
      </header>

      <StatCards variant="footer" columns={4} stats={kpiStats} />

      <section
        aria-label="Products data table"
        className="flex w-full flex-col overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default"
      >
        <div className="flex w-full flex-col gap-3 border-b border-separator-border p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <p className="text-body-2-regular text-text-tertiary">Total results</p>
            <p className="text-body-medium text-text-primary">
              {filtered.length.toLocaleString()} {filtered.length === 1 ? "product" : "products"}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <Select
              aria-label="Filter products by status"
              selectedKey={statusFilter}
              onSelectionChange={(key) => {
                setStatusFilter(String(key) as ProductStatusFilter);
                resetPage();
              }}
              className="w-full sm:w-48"
            >
              {productStatusFilters.map((filter) => (
                <SelectItem key={filter.id} id={filter.id} textValue={filter.label}>
                  {filter.label} ({statusCounts[filter.id]})
                </SelectItem>
              ))}
            </Select>
            <InputBase
              aria-label="Search products"
              placeholder="Search products"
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
          <Table aria-label="Products" size="md" className="min-w-[960px]" containerClassName="w-full">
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
                <div className="flex h-44 flex-col items-center justify-center gap-1 text-center">
                  <p className="text-body-medium text-text-secondary">
                    {products.length === 0 ? "No products yet" : "No products found"}
                  </p>
                  <p className="text-body-2-regular text-text-tertiary">
                    {products.length === 0
                      ? "Add your first product to select it when creating or editing orders."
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

      <Modal isOpen={modalOpen} onOpenChange={setModalOpen} size="md">
        <form onSubmit={(e) => void handleSave(e)}>
          <ModalHeader
            title={editingProduct ? "Edit product" : "Add product"}
            description="Products can be selected directly when creating or editing orders."
          />
          <ModalBody className="flex flex-col gap-4">
            <Input
              label="Product name"
              value={name}
              onChange={setName}
              placeholder="e.g. Linen kurta set"
              isRequired
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="SKU"
                value={sku}
                onChange={setSku}
                placeholder="e.g. LKS-001"
              />
              <Input
                label="Category"
                value={category}
                onChange={setCategory}
                placeholder="e.g. Apparel"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Price (PKR)"
                type="number"
                inputMode="numeric"
                value={price}
                onChange={setPrice}
                placeholder="e.g. 4800"
              />
              <Input
                label="Stock quantity"
                type="number"
                inputMode="numeric"
                value={stock}
                onChange={setStock}
                placeholder="e.g. 25"
              />
            </div>
            <Input
              label="Variants (comma-separated)"
              value={variantsInput}
              onChange={setVariantsInput}
              placeholder="e.g. Sand · Medium, Black · Large"
            />
            <Textarea
              label="Description"
              value={description}
              onChange={setDescription}
              placeholder="Optional notes about sizing, material, or packaging"
              rows={3}
            />
            <div className="flex items-center justify-between rounded-2lg bg-background-secondary-default px-3.5 py-2.5">
              <div>
                <p className="text-body-2-medium text-text-primary">Active in catalog</p>
                <p className="text-caption-1-regular text-text-tertiary">
                  Show this product in order item selectors
                </p>
              </div>
              <Switch aria-label="Active in catalog" isSelected={isActive} onChange={setIsActive} />
            </div>
            {formError && (
              <p className="text-body-2-regular text-text-error-primary" role="alert">
                {formError}
              </p>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : editingProduct ? "Save changes" : "Add product"}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      <Drawer
        isOpen={selectedProduct !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
        placement="end"
        size="lg"
      >
        {selectedProduct && (
          <>
            <DrawerHeader
              title={selectedProduct.name}
              description={
                [selectedProduct.sku ? `SKU ${selectedProduct.sku}` : null, selectedProduct.category]
                  .filter(Boolean)
                  .join(" · ") || "Product details"
              }
            />
            <DrawerBody className="flex flex-col gap-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2lg bg-background-secondary-default p-3">
                  <p className="text-caption-1-regular text-text-tertiary">Units ordered</p>
                  <p className="mt-1 text-title-3-semibold tabular-nums text-text-primary">
                    {selectedProduct.totalUnitsOrdered}
                  </p>
                </div>
                <div className="rounded-2lg bg-background-secondary-default p-3">
                  <p className="text-caption-1-regular text-text-tertiary">Confirmed</p>
                  <p className="mt-1 text-title-3-semibold tabular-nums text-text-primary">
                    {selectedProduct.confirmedUnits}
                  </p>
                </div>
                <div className="rounded-2lg bg-background-secondary-default p-3">
                  <p className="text-caption-1-regular text-text-tertiary">Orders</p>
                  <p className="mt-1 text-title-3-semibold tabular-nums text-text-primary">
                    {selectedProduct.orderCount}
                  </p>
                </div>
                <div className="rounded-2lg bg-background-secondary-default p-3">
                  <p className="text-caption-1-regular text-text-tertiary">Revenue</p>
                  <p className="mt-1 text-title-3-semibold tabular-nums text-text-primary">
                    {selectedProduct.price !== null ? formatCurrency(selectedProduct.revenue) : "-"}
                  </p>
                </div>
              </div>

              {selectedProduct.description && (
                <div className="rounded-2lg border border-border-button-default bg-background-primary-default p-4">
                  <p className="text-caption-1-medium text-text-tertiary">Description</p>
                  <p className="mt-1 text-body-2-regular text-text-primary">{selectedProduct.description}</p>
                </div>
              )}

              {selectedProduct.variants.length > 0 && (
                <div>
                  <p className="mb-2 text-body-2-medium text-text-primary">Variants</p>
                  <div className="flex flex-wrap gap-2">
                    {selectedProduct.variants.map((variant) => (
                      <Chip key={variant} variant="subtle" color="neutral">
                        {variant}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="mb-3 text-body-medium text-text-primary">Recent orders</h3>
                {selectedProductOrders.length === 0 ? (
                  <p className="rounded-2lg bg-background-inner-default p-4 text-body-2-regular text-text-tertiary">
                    No orders reference this product yet.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {selectedProductOrders.map((order) => (
                      <div
                        key={order.id}
                        className="rounded-2xl border border-border-button-default bg-background-primary-default p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-body-medium text-text-primary">{order.customerName}</span>
                          <OrderStatusChip status={order.status} />
                        </div>
                        <p className="mt-1 text-body-2-regular text-text-secondary">{order.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </DrawerBody>
          </>
        )}
      </Drawer>

      <AlertDialog
        isOpen={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete product?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.name}" from your catalog? Existing orders will keep their item names.`
            : ""
        }
        confirmLabel="Delete product"
        variant="danger"
        onConfirm={handleDelete}
      />
    </div>
  );
}
