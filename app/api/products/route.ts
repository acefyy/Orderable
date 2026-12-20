import { NextResponse } from "next/server";
import { z } from "zod";
import { createProduct, getProductsWithStats } from "@/lib/data";
import { readJsonBody } from "@/lib/api/request";
import { handleRouteError } from "@/lib/api/response";
import { requireApiSession } from "@/lib/session";

const createProductSchema = z.object({
  name: z.string().trim().min(1).max(160),
  sku: z.string().trim().max(80).nullable().optional(),
  category: z.string().trim().max(80).nullable().optional(),
  price: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
  stock: z.coerce.number().int().min(0).max(1_000_000).nullable().optional(),
  variants: z.array(z.string().trim().min(1).max(80)).max(50).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const products = await getProductsWithStats(session.user.id);
    return NextResponse.json({ products });
  } catch (error) {
    return handleRouteError("Failed to load products", error);
  }
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = createProductSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide a valid product name and details." },
      { status: 400 },
    );
  }

  try {
    const product = await createProduct(session.user.id, parsed.data);
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return handleRouteError("Failed to create product", error);
  }
}
