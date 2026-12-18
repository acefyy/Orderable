import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrderById, updateDemoOrder } from "@/lib/data";

const updateSchema = z.object({
  status: z.enum(["pending", "needs_information", "confirmed", "rejected"]).optional(),
  customerName: z.string().trim().min(1).optional(),
  deliveryAddress: z.string().trim().optional(),
  rejectionReason: z.string().trim().max(500).optional(),
});

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await getOrderById(id);
  return order
    ? NextResponse.json({ order })
    : NextResponse.json({ error: "Order not found" }, { status: 404 });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = updateSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid order update" }, { status: 400 });
  const existing = await getOrderById(id);
  if (!existing) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const order = await updateDemoOrder(id, parsed.data);
  return NextResponse.json({ order, persisted: false, mode: "demo" });
}
