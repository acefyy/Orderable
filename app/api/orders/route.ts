import { NextResponse } from "next/server";
import { z } from "zod";
import { createManualOrder, getOrders } from "@/lib/data";
import { requireApiSession } from "@/lib/session";
import { handleRouteError } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";

const itemSchema = z.object({
  productId: z.string().trim().nullable().optional(),
  itemName: z.string().trim().min(1),
  quantity: z.coerce.number().int().min(1).max(9999),
  variant: z.string().trim().nullable().optional(),
  notes: z.string().trim().nullable().optional(),
});

const createOrderSchema = z.object({
  customerName: z.string().trim().min(1),
  customerPhone: z.string().trim().min(4),
  deliveryAddress: z.string().trim().nullable().optional(),
  paymentMethod: z.string().trim().nullable().optional(),
  summary: z.string().trim().max(500).optional(),
  status: z.enum(["pending", "needs_information", "confirmed", "rejected"]).optional(),
  items: z.array(itemSchema).min(1),
});

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const orders = await getOrders(session.user.id);
    return NextResponse.json({ orders });
  } catch (error) {
    return handleRouteError("Failed to load orders", error);
  }
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = createOrderSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please fill in customer name, phone, and at least one item." },
      { status: 400 },
    );
  }

  try {
    const order = await createManualOrder(session.user.id, parsed.data);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleRouteError("Failed to create order", error);
  }
}
