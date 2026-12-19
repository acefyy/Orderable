import { NextResponse } from "next/server";
import { z } from "zod";
import { bulkUpdateOrders } from "@/lib/data";
import { requireApiSession } from "@/lib/session";
import { handleRouteError } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";

const bulkSchema = z.object({
  orderIds: z.array(z.string().min(1)).min(1).max(100),
  status: z.enum(["pending", "needs_information", "confirmed", "rejected"]),
  rejectionReason: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = bulkSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid bulk action payload" }, { status: 400 });
  }

  try {
    const updatedCount = await bulkUpdateOrders(
      session.user.id,
      parsed.data.orderIds,
      parsed.data.status,
      parsed.data.rejectionReason,
    );

    return NextResponse.json({ ok: true, updatedCount });
  } catch (error) {
    return handleRouteError("Failed to update orders", error);
  }
}
