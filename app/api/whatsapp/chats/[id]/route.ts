import { NextResponse } from "next/server";
import { z } from "zod";
import { toggleMonitoredChat } from "@/lib/data";
import { requireApiSession } from "@/lib/session";
import { handleRouteError } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";

const toggleSchema = z.object({
  isMonitored: z.boolean(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = toggleSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid chat update payload" }, { status: 400 });
  }

  try {
    const { id } = await params;
    const chat = await toggleMonitoredChat(session.user.id, id, parsed.data.isMonitored);
    if (!chat) {
      return NextResponse.json({ error: "Chat not found" }, { status: 404 });
    }

    return NextResponse.json({ chat });
  } catch (error) {
    return handleRouteError("Failed to update chat monitoring", error);
  }
}
