import { getMonitoredChats, getWhatsAppSummary } from "@/lib/data";
import { env } from "@/lib/env";
import { requirePageSession } from "@/lib/session";
import { getWorkerSessionStatus } from "@/lib/whatsapp/worker-client";
import { WhatsappClient } from "@/components/orderable/whatsapp-client";

export const dynamic = "force-dynamic";

export default async function WhatsAppPage() {
  const session = await requirePageSession();
  const [whatsapp, chats, workerSnapshot] = await Promise.all([
    getWhatsAppSummary(session.user.id),
    getMonitoredChats(session.user.id),
    getWorkerSessionStatus(session.user.id),
  ]);

  return (
    <WhatsappClient
      initialSession={whatsapp}
      initialChats={chats}
      initialWorkerReachable={Boolean(workerSnapshot?.reachable)}
      groqConfigured={Boolean(env.GROQ_API_KEY)}
    />
  );
}
