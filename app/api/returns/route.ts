import { NextResponse } from "next/server";
import { z } from "zod";
import { createReturn, getReturns } from "@/lib/data";
import { readJsonBody } from "@/lib/api/request";
import { handleRouteError } from "@/lib/api/response";
import { requireApiSession } from "@/lib/session";

const createReturnSchema = z.object({
  orderId: z.string().trim().max(120).nullable().optional(),
  productId: z.string().trim().max(120).nullable().optional(),
  customerName: z.string().trim().min(1).max(160),
  customerPhone: z.string().trim().min(1).max(60),
  itemName: z.string().trim().min(1).max(160),
  quantity: z.coerce.number().int().min(1).max(10_000).default(1),
  variant: z.string().trim().max(120).nullable().optional(),
  exchangeVariant: z.string().trim().max(120).nullable().optional(),
  reason: z.enum(["size_exchange", "damaged_item", "refused_cod", "wrong_item", "other"]),
  status: z.enum(["requested", "approved", "received", "resolved", "rejected"]).optional(),
  restockItem: z.boolean().default(true),
  refundAmount: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const returns = await getReturns(session.user.id);
    return NextResponse.json({ returns });
  } catch (error) {
    return handleRouteError("Failed to load returns", error);
  }
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = createReturnSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide valid customer, item, and return details." },
      { status: 400 },
    );
  }

  try {
    const record = await createReturn(session.user.id, parsed.data);
    return NextResponse.json({ returnItem: record }, { status: 201 });
  } catch (error) {
    return handleRouteError("Failed to log return", error);
  }
}
