import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteReturn, updateReturn } from "@/lib/data";
import { readJsonBody } from "@/lib/api/request";
import { handleRouteError } from "@/lib/api/response";
import { requireApiSession } from "@/lib/session";

const updateReturnSchema = z.object({
  status: z.enum(["requested", "approved", "received", "resolved", "rejected"]).optional(),
  reason: z.enum(["size_exchange", "damaged_item", "refused_cod", "wrong_item", "other"]).optional(),
  exchangeVariant: z.string().trim().max(120).nullable().optional(),
  restockItem: z.boolean().optional(),
  refundAmount: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  productId: z.string().trim().max(120).nullable().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = updateReturnSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid return update payload." }, { status: 400 });
  }

  try {
    const { id } = await params;
    const record = await updateReturn(session.user.id, id, parsed.data);
    if (!record) {
      return NextResponse.json({ error: "Return record not found" }, { status: 404 });
    }
    return NextResponse.json({ returnItem: record });
  } catch (error) {
    return handleRouteError("Failed to update return", error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    const deleted = await deleteReturn(session.user.id, id);
    if (!deleted) {
      return NextResponse.json({ error: "Return record not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError("Failed to delete return", error);
  }
}
