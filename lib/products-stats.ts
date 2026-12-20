import type { Order, Product, ProductWithStats } from "@/lib/types";

export function computeProductsWithStats(
  productList: Product[],
  ordersList: Pick<Order, "id" | "status" | "items">[],
): ProductWithStats[] {
  return productList.map((product) => {
    const normalizedName = product.name.trim().toLowerCase();
    let totalUnitsOrdered = 0;
    let confirmedUnits = 0;
    const matchedOrderIds = new Set<string>();

    for (const order of ordersList) {
      if (order.status === "rejected") continue;
      for (const item of order.items) {
        const matchesId = item.productId && item.productId === product.id;
        const matchesName = item.itemName.trim().toLowerCase() === normalizedName;
        if (matchesId || matchesName) {
          totalUnitsOrdered += item.quantity;
          if (order.status === "confirmed") {
            confirmedUnits += item.quantity;
          }
          matchedOrderIds.add(order.id);
        }
      }
    }

    const price = product.price ?? 0;
    return {
      ...product,
      totalUnitsOrdered,
      confirmedUnits,
      orderCount: matchedOrderIds.size,
      revenue: totalUnitsOrdered * price,
    };
  });
}
