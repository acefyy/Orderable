import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteProduct, updateProduct } from "@/lib/data";
import { readJsonBody } from "@/lib/api/request";
import { handleRouteError } from "@/lib/api/response";
import { requireApiSession } from "@/lib/session";

const updateProductSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  sku: z.string().trim().max(80).nullable().optional(),
  category: z.string().trim().max(80).nullable().optional(),
  price: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
  stock: z.coerce.number().int().min(0).max(1_000_000).nullable().optional(),
  variants: z.array(z.string().trim().min(1).max(80)).max(50).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = updateProductSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid product update payload." }, { status: 400 });
  }

  try {
    const { id } = await params;
    const product = await updateProduct(session.user.id, id, parsed.data);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ product });
  } catch (error) {
    return handleRouteError("Failed to update product", error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    const deleted = await deleteProduct(session.user.id, id);
    if (!deleted) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError("Failed to delete product", error);
  }
}
