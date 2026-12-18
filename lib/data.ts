import { count, sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { demoActivities, demoOrders, demoStats } from "@/lib/demo-data";
import type { Activity, DashboardStats, Order } from "@/lib/types";

export async function getDashboardData(): Promise<{
  stats: DashboardStats;
  orders: Order[];
  activities: Activity[];
  demoMode: boolean;
}> {
  if (!db || !isDatabaseConfigured) {
    return { stats: demoStats, orders: demoOrders, activities: demoActivities, demoMode: true };
  }

  const [statusCounts, recent] = await Promise.all([
    db.select({ status: orders.status, total: count() }).from(orders).groupBy(orders.status),
    db
      .select()
      .from(orders)
      .orderBy(sql`${orders.createdAt} desc`)
      .limit(8),
  ]);
  const stats = statusCounts.reduce<DashboardStats>(
    (result, row) => {
      result.total += Number(row.total);
      if (row.status === "pending") result.pending = Number(row.total);
      if (row.status === "needs_information") result.needsInformation = Number(row.total);
      if (row.status === "confirmed") result.confirmed = Number(row.total);
      if (row.status === "rejected") result.rejected = Number(row.total);
      return result;
    },
    { total: 0, pending: 0, needsInformation: 0, confirmed: 0, rejected: 0 },
  );

  return {
    stats,
    orders: recent.map((order) => ({
      id: order.id,
      customerName: order.customerName ?? "Unknown customer",
      customerPhone: order.customerPhone ?? "Not provided",
      summary: order.aiSummary,
      status: order.status,
      paymentMethod: order.paymentMethod,
      confidence: order.confidence,
      receivedAt: (order.lastMessageAt ?? order.createdAt).toISOString(),
      deliveryAddress: order.deliveryAddress,
      missingInformation: order.missingInformation,
      suggestedReply: order.suggestedReply,
      items: [],
      messages: [],
    })),
    activities: [],
    demoMode: false,
  };
}

export async function getOrders(): Promise<{ orders: Order[]; demoMode: boolean }> {
  const data = await getDashboardData();
  return { orders: data.orders, demoMode: data.demoMode };
}

export async function getOrderById(id: string): Promise<Order | undefined> {
  const data = await getDashboardData();
  return data.orders.find((order) => order.id === id);
}

export async function updateDemoOrder(id: string, changes: Partial<Order>): Promise<Order | undefined> {
  const order = demoOrders.find((item) => item.id === id);
  if (!order) return undefined;
  Object.assign(order, changes);
  return order;
}
