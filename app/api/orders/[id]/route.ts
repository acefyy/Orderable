import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteOrder, getOrderById, updateOrder } from "@/lib/data";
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

const updateSchema = z.object({
  status: z.enum(["pending", "needs_information", "confirmed", "rejected"]).optional(),
  customerName: z.string().trim().min(1).optional(),
  customerPhone: z.string().trim().min(1).optional(),
  deliveryAddress: z.string().trim().nullable().optional(),
  paymentMethod: z.string().trim().nullable().optional(),
  summary: z.string().trim().min(1).max(600).optional(),
  rejectionReason: z.string().trim().max(500).nullable().optional(),
  missingInformation: z.array(z.string().trim().min(1)).optional(),
  items: z.array(itemSchema).optional(),
});

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    const order = await getOrderById(session.user.id, id);
    return order
      ? NextResponse.json({ order })
      : NextResponse.json({ error: "Order not found" }, { status: 404 });
  } catch (error) {
    return handleRouteError("Failed to load order", error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = updateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order update payload" }, { status: 400 });
  }

  try {
    const { id } = await params;
    const updated = await updateOrder(session.user.id, id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    return NextResponse.json({ order: updated, persisted: true });
  } catch (error) {
    return handleRouteError("Failed to update order", error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    const deleted = await deleteOrder(session.user.id, id);
    if (!deleted) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError("Failed to delete order", error);
  }
}
