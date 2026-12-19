import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { monitoredChats } from "@/lib/db/schema";
import { getOrCreateWhatsAppSession } from "@/lib/data";
import { verifyWorkerRequest } from "@/lib/security/worker-auth";
import { handleRouteError } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";

const chatsSchema = z.object({
  userId: z.string().min(1),
  chats: z
    .array(
      z.object({
        chatId: z.string().min(1),
        contactName: z.string().nullable().optional(),
        phoneNumber: z.string().nullable().optional(),
      }),
    )
    .max(200),
});

export async function POST(request: Request) {
  const authError = verifyWorkerRequest(request);
  if (authError) return authError;

  if (!db) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = chatsSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid chats payload" }, { status: 400 });
  }

  try {
    const { userId, chats } = parsed.data;
    const session = await getOrCreateWhatsAppSession(userId);

    for (const chat of chats) {
      const existing = await db
        .select({
          id: monitoredChats.id,
          contactName: monitoredChats.contactName,
          phoneNumber: monitoredChats.phoneNumber,
        })
        .from(monitoredChats)
        .where(
          and(
            eq(monitoredChats.userId, userId),
            eq(monitoredChats.whatsappSessionId, session.id),
            eq(monitoredChats.chatId, chat.chatId),
          ),
        )
        .limit(1);

      if (existing[0]) {
        const nextName = chat.contactName?.trim() || existing[0].contactName;
        const nextPhone = chat.phoneNumber?.trim() || existing[0].phoneNumber;
        if (nextName !== existing[0].contactName || nextPhone !== existing[0].phoneNumber) {
          await db
            .update(monitoredChats)
            .set({
              contactName: nextName ?? null,
              phoneNumber: nextPhone ?? null,
              updatedAt: new Date(),
            })
            .where(eq(monitoredChats.id, existing[0].id));
        }
      } else {
        await db
          .insert(monitoredChats)
          .values({
            userId,
            whatsappSessionId: session.id,
            chatId: chat.chatId,
            contactName: chat.contactName ?? null,
            phoneNumber: chat.phoneNumber ?? null,
            isMonitored: session.autoMonitorNewChats,
          })
          .onConflictDoNothing();
      }
    }

    return NextResponse.json({ ok: true, count: chats.length });
  } catch (error) {
    return handleRouteError("Failed to sync WhatsApp chats", error);
  }
}
