import { NextResponse } from "next/server";
import { getOrders, ordersToCsv } from "@/lib/data";
import { requireApiSession } from "@/lib/session";
import { handleRouteError } from "@/lib/api/response";
import type { OrderStatus } from "@/lib/types";

const validStatuses = new Set<OrderStatus>(["pending", "needs_information", "confirmed", "rejected"]);
const EXPORT_LIMIT = 5_000;

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");

    let list = await getOrders(session.user.id, { limit: EXPORT_LIMIT });
    if (statusParam && validStatuses.has(statusParam as OrderStatus)) {
      list = list.filter((order) => order.status === statusParam);
    }

    const csv = ordersToCsv(list);
    const dateStamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="orderable-orders-${dateStamp}.csv"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return handleRouteError("Failed to export orders", error);
  }
}
