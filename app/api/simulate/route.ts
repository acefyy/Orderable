import { NextResponse } from "next/server";
import { z } from "zod";
import { simulationExtraction } from "@/lib/ai/processor";

const requestSchema = z.object({
  sample: z.enum(["complete", "missing-address", "inquiry", "fragmented", "modification", "cancellation"]),
  message: z.string().min(1),
});

export async function POST(request: Request) {
  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid simulation request" }, { status: 400 });
  const output = simulationExtraction(parsed.data.sample, parsed.data.message);
  return NextResponse.json({ output, persisted: false, mode: "demo" });
}
