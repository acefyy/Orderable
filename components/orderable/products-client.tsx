"use client";

import { useMemo, useState } from "react";
import {
  RiAddLine,
  RiBox3Line,
  RiCheckLine,
  RiDeleteBinLine,
  RiEditLine,
  RiShoppingBag3Line,
  RiWallet3Line,
} from "@remixicon/react";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { Chip } from "@/components/base/badges/chip";
import { Counter } from "@/components/base/badges/counter";
import { Button } from "@/components/base/buttons/button";
import { Drawer, DrawerBody, DrawerHeader } from "@/components/base/drawer/drawer";
import { Input } from "@/components/base/input/input";
import { AlertDialog, Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { SearchField } from "@/components/base/search-field/search-field";
import { Switch } from "@/components/base/switch/switch";
import { Textarea } from "@/components/base/textarea/textarea";
import { toast } from "@/components/base/toast/toast";
import { OrderStatusChip } from "@/components/orderable/order-status-chip";
import { PageBreadcrumb } from "@/components/orderable/page-breadcrumb";
import { computeProductsWithStats } from "@/lib/products-stats";
import type { Order, Product, ProductWithStats } from "@/lib/types";

const PANEL_CLASS =
  "rounded-3xl border border-border-button-default bg-background-secondary-default p-5";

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
  const [query, setQuery] = useState("");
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

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return products;
    return products.filter((product) =>
      `${product.name} ${product.sku ?? ""} ${product.category ?? ""} ${product.variants.join(" ")}`
        .toLowerCase()
        .includes(normalized),
    );
  }, [products, query]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedId) ?? null,
    [products, selectedId],
  );

  const selectedProductOrders = useMemo(() => {
    if (!selectedProduct) return [];
    const normalizedName = selectedProduct.name.trim().toLowerCase();
    return initialOrders.filter((order) =>
      order.items.some(
        (item) =>
          (item.productId && item.productId === selectedProduct.id) ||
          item.itemName.trim().toLowerCase() === normalizedName,
      ),
    );
  }, [initialOrders, selectedProduct]);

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

      const [recomputed] = computeProductsWithStats([body.product], initialOrders);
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
          <div className="w-full sm:w-64">
            <SearchField
              aria-label="Search products"
              placeholder="Search name, SKU, or category"
              value={query}
              onChange={setQuery}
            />
          </div>
          <Button leadingIcon={RiAddLine} onClick={openCreateModal}>
            Add product
          </Button>
        </div>
      </header>

      <StatCards variant="footer" columns={4} stats={kpiStats} />

      <section className={PANEL_CLASS}>
        <div className="flex items-center justify-between gap-3 border-b border-separator-border pb-4">
          <div className="flex items-center gap-2">
            <RiBox3Line className="size-5 text-foreground-icon-secondary" aria-hidden />
            <h2 className="text-title-2-medium text-text-primary">Catalog</h2>
          </div>
          <Counter color="neutral">{filtered.length}</Counter>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-2lg bg-background-inner-default px-4 py-12 text-center">
            <RiBox3Line className="size-8 text-foreground-icon-tertiary" aria-hidden />
            <p className="mt-3 text-body-medium text-text-primary">
              {products.length === 0 ? "No products yet" : "No products match your search"}
            </p>
            <p className="mt-1 max-w-sm text-body-2-regular text-text-secondary">
              {products.length === 0
                ? "Add your first product to select it when creating or editing orders and track sales stats."
                : "Try searching with a different product name, SKU, or category."}
            </p>
            {products.length === 0 && (
              <Button size="small" leadingIcon={RiAddLine} onClick={openCreateModal} className="mt-4">
                Add product
              </Button>
            )}
          </div>
        ) : (
          <div className="mt-2 flex flex-col divide-y divide-separator-border">
            {filtered.map((product) => (
              <div
                key={product.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-2"
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(product.id)}
                  className="min-w-0 flex-1 cursor-pointer text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-body-medium text-text-primary">{product.name}</span>
                    <Chip variant="subtle" color={product.isActive ? "lime" : "neutral"}>
                      {product.isActive ? "Active" : "Paused"}
                    </Chip>
                    {product.category && (
                      <Chip variant="subtle" color="neutral">
                        {product.category}
                      </Chip>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption-1-regular text-text-tertiary">
                    {product.sku && <span>SKU {product.sku}</span>}
                    <span>{product.price !== null ? formatCurrency(product.price) : "No price set"}</span>
                    <span>{product.stock !== null ? `${product.stock} in stock` : "Stock untracked"}</span>
                    {product.variants.length > 0 && (
                      <span>{product.variants.length} variant{product.variants.length === 1 ? "" : "s"}</span>
                    )}
                  </div>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                  <div className="text-start sm:text-end">
                    <p className="text-body-2-medium tabular-nums text-text-primary">
                      {product.totalUnitsOrdered} {product.totalUnitsOrdered === 1 ? "unit" : "units"}
                    </p>
                    <p className="text-caption-2-regular tabular-nums text-text-tertiary">
                      {product.price !== null ? formatCurrency(product.revenue) : `${product.orderCount} orders`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="small"
                      variant="ghost"
                      iconOnly
                      leadingIcon={RiEditLine}
                      aria-label={`Edit ${product.name}`}
                      onClick={() => openEditModal(product)}
                    />
                    <Button
                      size="small"
                      variant="ghost"
                      iconOnly
                      leadingIcon={RiDeleteBinLine}
                      aria-label={`Delete ${product.name}`}
                      onClick={() => setDeleteTarget(product)}
                    />
                  </div>
                </div>
              </div>
            ))}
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
