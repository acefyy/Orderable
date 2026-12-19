import { createHash, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, open, readFile, rm } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  jidNormalizedUser,
  useMultiFileAuthState,
  type Chat,
  type Contact,
  type WAMessage,
  type WASocket,
} from "baileys";
import { Boom } from "@hapi/boom";
import QRCode from "qrcode";
import { DurableIngestQueue } from "./queue";

// Load env files with the same precedence as Next.js in production.
// Existing process env (e.g. PM2 `env`) is never overwritten.
for (const envFile of [".env.production.local", ".env.local", ".env.production", ".env"]) {
  if (existsSync(envFile) && typeof process.loadEnvFile === "function") {
    try {
      process.loadEnvFile(envFile);
    } catch {
      // Ignore optional env file read issues.
    }
  }
}

type ConnectionStatus =
  | "disconnected"
  | "connecting"
  | "qr_ready"
  | "connected"
  | "reconnecting"
  | "error";

type ManagedSession = {
  userId: string;
  socket: WASocket | null;
  status: ConnectionStatus;
  qrCode: string | null;
  pairingCode: string | null;
  phoneNumber: string | null;
  displayName: string | null;
  lastConnectedAt: string | null;
  lastError: string | null;
  reconnectTimer: NodeJS.Timeout | null;
  reconnectAttempts: number;
  manuallyDisconnected: boolean;
  pendingPairingPhone: string | null;
  pairingCodeRequested: boolean;
};

const WORKER_SECRET = process.env.WORKER_INTERNAL_SECRET?.trim() ?? "";
// Worker is localhost-only by default; Nginx fronts the web app.
const WORKER_HOST = process.env.WORKER_HOST?.trim() || "127.0.0.1";
// Prefer WORKER_PORT for the standalone worker; fall back to PORT for hosts
// that inject it (e.g. Railway).
const WORKER_PORT = Number(process.env.WORKER_PORT || process.env.PORT || 4001);
// The worker talks to Next.js over loopback to avoid round-tripping through Nginx.
const APP_URL = (
  process.env.WEB_INTERNAL_URL ||
  process.env.BETTER_AUTH_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "http://127.0.0.1:3000"
).replace(/\/$/, "");
const AUTH_BASE_DIR = path.resolve(process.env.WHATSAPP_AUTH_DIR || ".worker-auth");
const MAX_JSON_BODY_BYTES = 64 * 1024;
const MAX_USER_ID_LENGTH = 128;

let workerLockPath: string | null = null;

const sessions = new Map<string, ManagedSession>();
let cachedBaileysVersion: [number, number, number] | null = null;

function authDirForUser(userId: string): string {
  const hash = createHash("sha256").update(userId).digest("hex").slice(0, 24);
  return path.join(AUTH_BASE_DIR, `session-${hash}`);
}

function isPnJid(jid: string | null | undefined): boolean {
  if (!jid) return false;
  return jid.endsWith("@s.whatsapp.net") || jid.endsWith("@c.us");
}

function formatPhoneFromJid(jid: string | null | undefined): string | null {
  // LID JIDs contain an internal identifier, not a phone number.
  if (!jid || !isPnJid(jid)) return null;
  const raw = jid.split("@")[0]?.split(":")[0] ?? "";
  const digits = raw.replace(/\D/g, "");
  return digits ? `+${digits}` : null;
}

function isDirectChatJid(jid: string | null | undefined): boolean {
  if (!jid) return false;
  if (jid === "status@broadcast") return false;
  if (jid.endsWith("@g.us")) return false;
  if (jid.endsWith("@broadcast")) return false;
  if (jid.endsWith("@newsletter")) return false;
  return isPnJid(jid) || jid.endsWith("@lid");
}

type SyncedChat = {
  chatId: string;
  contactName: string | null;
  phoneNumber: string | null;
};

function toSyncedChat(
  chatId: string | null | undefined,
  contactName: string | null | undefined,
): SyncedChat | null {
  if (!chatId || !isDirectChatJid(chatId)) return null;
  const normalized = isPnJid(chatId) ? jidNormalizedUser(chatId) : chatId;
  return {
    chatId: normalized,
    contactName: contactName?.trim() || null,
    phoneNumber: formatPhoneFromJid(normalized),
  };
}

function chatsFromContacts(contacts: Contact[]): SyncedChat[] {
  const result: SyncedChat[] = [];
  for (const contact of contacts) {
    const pnJid = contact.phoneNumber && isDirectChatJid(contact.phoneNumber) ? contact.phoneNumber : null;
    const rawId = contact.id && isDirectChatJid(contact.id) ? contact.id : null;
    const chatId = pnJid ?? rawId;
    if (!chatId) continue;
    const name = contact.name || contact.notify || contact.verifiedName || null;
    const synced = toSyncedChat(chatId, name);
    if (synced) result.push(synced);
  }
  return result;
}

function chatsFromHistory(chats: Chat[]): SyncedChat[] {
  const result: SyncedChat[] = [];
  for (const chat of chats) {
    const synced = toSyncedChat(chat.id, chat.name);
    if (synced) result.push(synced);
  }
  return result;
}

function extractTextFromMessage(message: WAMessage["message"]): { content: string; messageType: string } | null {
  if (!message) return null;

  if (message.conversation) {
    return { content: message.conversation, messageType: "text" };
  }
  if (message.extendedTextMessage?.text) {
    return { content: message.extendedTextMessage.text, messageType: "text" };
  }
  if (message.imageMessage?.caption) {
    return { content: message.imageMessage.caption, messageType: "image_caption" };
  }
  if (message.videoMessage?.caption) {
    return { content: message.videoMessage.caption, messageType: "video_caption" };
  }
  if (message.documentWithCaptionMessage?.message?.documentMessage?.caption) {
    return {
      content: message.documentWithCaptionMessage.message.documentMessage.caption,
      messageType: "document_caption",
    };
  }
  if (message.buttonsResponseMessage?.selectedDisplayText) {
    return {
      content: message.buttonsResponseMessage.selectedDisplayText,
      messageType: "button_reply",
    };
  }
  if (message.listResponseMessage?.title) {
    return { content: message.listResponseMessage.title, messageType: "list_reply" };
  }
  if (message.ephemeralMessage?.message) {
    return extractTextFromMessage(message.ephemeralMessage.message);
  }
  if (message.viewOnceMessage?.message) {
    return extractTextFromMessage(message.viewOnceMessage.message);
  }
  if (message.viewOnceMessageV2?.message) {
    return extractTextFromMessage(message.viewOnceMessageV2.message);
  }
  return { content: "Unsupported WhatsApp media requires manual review.", messageType: "unsupported_media" };
}

function snapshotSession(session: ManagedSession) {
  return {
    userId: session.userId,
    status: session.status,
    qrCode: session.qrCode,
    pairingCode: session.pairingCode,
    phoneNumber: session.phoneNumber,
    displayName: session.displayName,
    lastConnectedAt: session.lastConnectedAt,
    lastError: session.lastError,
  };
}

type SessionSnapshot = ReturnType<typeof snapshotSession>;

// A single in-flight connect per seller prevents duplicate sockets when the
// web app polls status while restoreActiveSessions() or a reconnect is running.
const activeConnects = new Map<string, Promise<SessionSnapshot>>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function postToWeb(
  endpoint: string,
  body: unknown,
  options: { timeoutMs?: number; attempts?: number } = {},
): Promise<boolean> {
  const attempts = Math.max(1, options.attempts ?? 3);
  const timeoutMs = options.timeoutMs ?? 15_000;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let retryable = true;

    try {
      const response = await fetch(`${APP_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${WORKER_SECRET}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (response.ok) return true;

      const text = await response.text().catch(() => "");
      console.error(
        `[worker] POST ${endpoint} failed (${response.status})${attempt < attempts ? ", retrying" : ""}: ${text}`,
      );
      retryable = response.status >= 500 || response.status === 408 || response.status === 429;
    } catch (err) {
      const message =
        err instanceof Error && err.name === "AbortError"
          ? `timed out after ${timeoutMs}ms`
          : err instanceof Error
            ? err.message
            : String(err);
      console.error(
        `[worker] POST ${endpoint} network error${attempt < attempts ? ", retrying" : ""}: ${message}`,
      );
    } finally {
      clearTimeout(timer);
    }

    if (!retryable) return false;
    if (attempt < attempts) await sleep(Math.min(1_000 * attempt, 5_000));
  }

  return false;
}

async function syncStatusToWeb(session: ManagedSession): Promise<void> {
  await postToWeb("/api/internal/whatsapp/status", snapshotSession(session), { attempts: 2 });
}

async function syncChatsToWeb(userId: string, entries: SyncedChat[]): Promise<void> {
  const byChatId = new Map<string, SyncedChat>();
  for (const entry of entries) {
    const existing = byChatId.get(entry.chatId);
    if (!existing) {
      byChatId.set(entry.chatId, entry);
      continue;
    }
    byChatId.set(entry.chatId, {
      ...existing,
      contactName: existing.contactName || entry.contactName,
      phoneNumber: existing.phoneNumber || entry.phoneNumber,
    });
  }

  const chats = Array.from(byChatId.values()).slice(0, 200);
  if (chats.length === 0) return;
  await postToWeb("/api/internal/whatsapp/chats", { userId, chats }, { attempts: 2 });
}

async function resolvePnJidForLid(socket: WASocket, lidJid: string): Promise<string | null> {
  try {
    const pn = await socket.signalRepository?.lidMapping?.getPNForLID(lidJid);
    if (!pn) return null;
    const normalized = jidNormalizedUser(pn);
    return isPnJid(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

// Disk outbox survives worker restarts. Each seller is drained serially and
// a failed head blocks later messages for that seller until it is accepted.
const durableIngestQueue = new DurableIngestQueue<Record<string, unknown>>(AUTH_BASE_DIR);
const ingestDrains = new Map<string, Promise<void>>();
const ingestRetryTimers = new Map<string, NodeJS.Timeout>();
const purgingUsers = new Set<string>();

async function drainSellerIngest(userId: string): Promise<void> {
  if (purgingUsers.has(userId)) return;
  const entry = await durableIngestQueue.head(userId);
  if (!entry) {
    const queue = await durableIngestQueue.list();
    const pending = queue.find((candidate) => candidate.userId === userId);
    if (pending && !ingestRetryTimers.has(userId)) {
      const timer = setTimeout(() => {
        ingestRetryTimers.delete(userId);
        startSellerIngestDrain(userId);
      }, Math.max(1, pending.nextAttemptAt - Date.now()));
      timer.unref();
      ingestRetryTimers.set(userId, timer);
    }
    return;
  }

  const accepted = await postToWeb("/api/internal/whatsapp/ingest", entry.payload, {
    timeoutMs: 20_000,
    attempts: 3,
  });
  if (accepted) {
    await durableIngestQueue.acknowledge(entry.id);
  } else {
    await durableIngestQueue.defer(entry.id, "Ingest endpoint did not accept message");
  }
  await drainSellerIngest(userId);
}

function startSellerIngestDrain(userId: string) {
  if (ingestDrains.has(userId) || purgingUsers.has(userId)) return;
  const task = drainSellerIngest(userId)
    .catch((err) => console.error(`[worker] Durable ingest queue error for ${userId}:`, err))
    .finally(() => {
      if (ingestDrains.get(userId) === task) ingestDrains.delete(userId);
    });
  ingestDrains.set(userId, task);
}

async function enqueueIngest(userId: string, payload: Record<string, unknown>): Promise<void> {
  const id = String(payload.whatsappMessageId ?? "");
  if (!id || purgingUsers.has(userId)) return;
  try {
    await durableIngestQueue.enqueue({
      id: `${userId}:${id}`,
      userId,
      payload,
      attempts: 0,
      nextAttemptAt: Date.now(),
      lastError: null,
    });
    startSellerIngestDrain(userId);
  } catch (err) {
    console.error(`[worker] Could not persist incoming message for ${userId}:`, err);
  }
}

async function purgeSellerIngest(userId: string): Promise<void> {
  purgingUsers.add(userId);
  const timer = ingestRetryTimers.get(userId);
  if (timer) clearTimeout(timer);
  ingestRetryTimers.delete(userId);
  const activeDrain = ingestDrains.get(userId);
  if (activeDrain) {
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, 65_000);
      void activeDrain.then(
        () => { clearTimeout(timeout); resolve(); },
        () => { clearTimeout(timeout); resolve(); },
      );
    });
  }
  await durableIngestQueue.removeUser(userId);
}

function getOrInitManagedSession(userId: string): ManagedSession {
  const existing = sessions.get(userId);
  if (existing) return existing;

  const created: ManagedSession = {
    userId,
    socket: null,
    status: "disconnected",
    qrCode: null,
    pairingCode: null,
    phoneNumber: null,
    displayName: null,
    lastConnectedAt: null,
    lastError: null,
    reconnectTimer: null,
    reconnectAttempts: 0,
    manuallyDisconnected: false,
    pendingPairingPhone: null,
    pairingCodeRequested: false,
  };
  sessions.set(userId, created);
  return created;
}

async function getBaileysVersion(): Promise<[number, number, number]> {
  if (cachedBaileysVersion) return cachedBaileysVersion;
  try {
    const { version } = await fetchLatestBaileysVersion();
    cachedBaileysVersion = version;
    return version;
  } catch {
    return [2, 3000, 1027934701];
  }
}

async function openUserSession(
  userId: string,
  options: { phoneNumber?: string } = {},
): Promise<SessionSnapshot> {
  const session = getOrInitManagedSession(userId);

  if (session.reconnectTimer) {
    clearTimeout(session.reconnectTimer);
    session.reconnectTimer = null;
  }

  // If already connected and no fresh pairing requested, return current snapshot
  if (session.status === "connected" && session.socket && !options.phoneNumber) {
    return snapshotSession(session);
  }

  // Close existing socket cleanly if restarting
  if (session.socket) {
    try {
      session.socket.ev.removeAllListeners("connection.update");
      session.socket.ev.removeAllListeners("creds.update");
      session.socket.ev.removeAllListeners("messages.upsert");
      session.socket.ev.removeAllListeners("chats.upsert");
      session.socket.ev.removeAllListeners("contacts.upsert");
      session.socket.ev.removeAllListeners("contacts.update");
      session.socket.ev.removeAllListeners("messaging-history.set");
      session.socket.end(undefined);
    } catch {
      // Ignore cleanup errors on stale socket.
    }
    session.socket = null;
  }

  const sanitizedPhone = options.phoneNumber ? options.phoneNumber.replace(/\D/g, "") : null;
  session.manuallyDisconnected = false;
  session.status = "connecting";
  session.qrCode = null;
  session.pairingCode = null;
  session.lastError = null;
  session.pendingPairingPhone = sanitizedPhone || null;
  session.pairingCodeRequested = false;

  await syncStatusToWeb(session);

  const authDir = authDirForUser(userId);
  await mkdir(authDir, { recursive: true });

  // If phone-number pairing is requested and old unregistered auth exists, clear it so Baileys pairs cleanly
  if (sanitizedPhone) {
    await rm(authDir, { recursive: true, force: true });
    await mkdir(authDir, { recursive: true });
  }

  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  const version = await getBaileysVersion();

  const socket = makeWASocket({
    version,
    auth: state,
    browser: Browsers.ubuntu("Orderable"),
    printQRInTerminal: false,
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });

  session.socket = socket;

  socket.ev.on("creds.update", () => {
    void saveCreds().catch((err) => {
      console.error(`[worker] Failed to save WhatsApp credentials for ${userId}:`, err);
    });
  });

  socket.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
    // Ignore events from superseded sockets
    if (session.socket !== socket) return;

    if (qr) {
      if (session.pendingPairingPhone && !state.creds.registered && !session.pairingCodeRequested) {
        session.pairingCodeRequested = true;
        try {
          const code = await socket.requestPairingCode(session.pendingPairingPhone);
          const formatted = code.match(/.{1,4}/g)?.join("-") ?? code;
          session.pairingCode = formatted;
          session.qrCode = null;
          session.status = "qr_ready";
          session.lastError = null;
          console.log(`[worker] Pairing code ready for user ${userId}`);
        } catch (err) {
          session.lastError =
            err instanceof Error ? err.message : "Failed to generate WhatsApp pairing code.";
          session.status = "error";
        }
        await syncStatusToWeb(session);
      } else if (!session.pendingPairingPhone) {
        try {
          session.qrCode = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
          session.pairingCode = null;
          session.status = "qr_ready";
          session.lastError = null;
          console.log(`[worker] QR code ready for user ${userId}`);
        } catch (err) {
          session.lastError = err instanceof Error ? err.message : "Failed to render QR code.";
          session.status = "error";
        }
        await syncStatusToWeb(session);
      }
    }

    if (connection === "open") {
      session.status = "connected";
      session.qrCode = null;
      session.pairingCode = null;
      session.lastError = null;
      session.reconnectAttempts = 0;
      session.pendingPairingPhone = null;
      session.lastConnectedAt = new Date().toISOString();
      session.phoneNumber = formatPhoneFromJid(socket.user?.id) ?? session.phoneNumber;
      session.displayName = socket.user?.name ?? session.displayName;
      console.log(`[worker] Connected WhatsApp for user ${userId} (${session.phoneNumber ?? "unknown"})`);
      await syncStatusToWeb(session);
    }

    if (connection === "close") {
      if (session.manuallyDisconnected) {
        session.status = "disconnected";
        session.qrCode = null;
        session.pairingCode = null;
        await syncStatusToWeb(session);
        return;
      }

      const statusCode = (lastDisconnect?.error as Boom | undefined)?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;

      if (loggedOut) {
        console.warn(`[worker] Session logged out for user ${userId}; clearing auth files.`);
        session.socket = null;
        session.status = "disconnected";
        session.qrCode = null;
        session.pairingCode = null;
        session.phoneNumber = null;
        session.displayName = null;
        session.lastError = "WhatsApp session was logged out from your phone. Please reconnect.";
        await rm(authDir, { recursive: true, force: true }).catch(() => {});
        await syncStatusToWeb(session);
        return;
      }

      if (session.reconnectAttempts >= 6) {
        session.socket = null;
        session.status = "error";
        session.qrCode = null;
        session.pairingCode = null;
        session.lastError = "Connection dropped repeatedly. Click Start connection to try again.";
        await syncStatusToWeb(session);
        return;
      }

      session.reconnectAttempts += 1;
      session.status = "reconnecting";
      session.lastError = null;
      await syncStatusToWeb(session);

      const delayMs = Math.min(2_000 * session.reconnectAttempts, 15_000);
      console.log(
        `[worker] Reconnecting user ${userId} in ${delayMs}ms (attempt ${session.reconnectAttempts})`,
      );
      session.reconnectTimer = setTimeout(() => {
        void connectUserSession(userId).catch((err) => {
          console.error(`[worker] Reconnect failed for user ${userId}:`, err);
        });
      }, delayMs);
    }
  });

  socket.ev.on("chats.upsert", (incomingChats) => {
    if (session.socket !== socket) return;
    void syncChatsToWeb(userId, chatsFromHistory(incomingChats));
  });

  socket.ev.on("contacts.upsert", (incoming) => {
    if (session.socket !== socket) return;
    void syncChatsToWeb(userId, chatsFromContacts(incoming));
  });

  socket.ev.on("contacts.update", (updates) => {
    if (session.socket !== socket) return;
    void syncChatsToWeb(userId, chatsFromContacts(updates as Contact[]));
  });

  socket.ev.on("messaging-history.set", ({ chats, contacts }) => {
    if (session.socket !== socket) return;
    void syncChatsToWeb(userId, [...chatsFromHistory(chats), ...chatsFromContacts(contacts)]);
  });

  socket.ev.on("messages.upsert", async ({ messages: incomingMessages, type }) => {
    if (session.socket !== socket) return;
    // "append" covers offline/queued messages that arrive after reconnect.
    if (type !== "notify" && type !== "append") return;

    for (const msg of incomingMessages) {
      const key = msg.key as typeof msg.key & { remoteJidAlt?: string };
      const rawJid = key.remoteJid;
      if (!isDirectChatJid(rawJid)) continue;

      let resolvedJid = rawJid!;
      if (rawJid!.endsWith("@lid")) {
        const alt = key.remoteJidAlt;
        if (alt && isDirectChatJid(alt) && isPnJid(alt)) {
          resolvedJid = jidNormalizedUser(alt);
        } else {
          const pn = await resolvePnJidForLid(socket, rawJid!);
          if (pn) resolvedJid = pn;
        }
      } else {
        resolvedJid = jidNormalizedUser(rawJid!);
      }

      const extracted = extractTextFromMessage(msg.message);
      if (!extracted || !extracted.content.trim()) continue;

      const whatsappMessageId = key.id || `${resolvedJid}-${Date.now()}`;
      const direction = key.fromMe ? "outgoing" : "incoming";
      const rawTimestamp = msg.messageTimestamp as unknown;
      const timestampSeconds =
        typeof rawTimestamp === "number"
          ? rawTimestamp
          : rawTimestamp && typeof (rawTimestamp as { toNumber?: () => number }).toNumber === "function"
            ? (rawTimestamp as { toNumber: () => number }).toNumber()
            : Number(rawTimestamp ?? 0);
      const timestampIso =
        Number.isFinite(timestampSeconds) && timestampSeconds > 0
          ? new Date(timestampSeconds * 1000).toISOString()
          : new Date().toISOString();

      // Ingest must not block the Baileys event loop; queue per seller so
      // messages keep their order and retry on transient failures.
      await enqueueIngest(userId, {
        userId,
        chatId: resolvedJid,
        whatsappMessageId,
        customerName: key.fromMe ? null : (msg.pushName ?? null),
        customerPhone: formatPhoneFromJid(resolvedJid),
        content: extracted.content,
        direction,
        messageType: extracted.messageType,
        timestamp: timestampIso,
      });
    }
  });

  return snapshotSession(session);
}

async function connectUserSession(
  userId: string,
  options: { phoneNumber?: string } = {},
): Promise<SessionSnapshot> {
  const inFlight = activeConnects.get(userId);
  if (inFlight) {
    if (!options.phoneNumber) return inFlight;
    // Let an auto-restore finish before pairing with a fresh phone number.
    await inFlight.catch(() => {});
  }

  const promise = openUserSession(userId, options)
    .catch(async (err) => {
      const session = getOrInitManagedSession(userId);
      session.socket = null;
      session.status = "error";
      session.qrCode = null;
      session.pairingCode = null;
      session.lastError =
        err instanceof Error && err.message
          ? err.message
          : "Failed to start WhatsApp session.";
      await syncStatusToWeb(session);
      throw err;
    })
    .finally(() => {
      if (activeConnects.get(userId) === promise) activeConnects.delete(userId);
    });
  activeConnects.set(userId, promise);
  return promise;
}

async function disconnectUserSession(userId: string) {
  const inFlight = activeConnects.get(userId);
  if (inFlight) await inFlight.catch(() => {});

  const session = getOrInitManagedSession(userId);
  session.manuallyDisconnected = true;
  if (session.reconnectTimer) {
    clearTimeout(session.reconnectTimer);
    session.reconnectTimer = null;
  }

  const socket = session.socket;
  session.socket = null;
  if (socket) {
    try {
      if (session.status === "connected") {
        await socket.logout();
      }
    } catch {
      // Logout may throw if already closed.
    }
    try {
      socket.end(undefined);
    } catch {
      // Ignore socket close error.
    }
  }

  await rm(authDirForUser(userId), { recursive: true, force: true }).catch(() => {});

  session.status = "disconnected";
  session.qrCode = null;
  session.pairingCode = null;
  session.phoneNumber = null;
  session.displayName = null;
  session.lastError = null;
  session.pendingPairingPhone = null;
  session.pairingCodeRequested = false;

  await syncStatusToWeb(session);
  return snapshotSession(session);
}

function isAuthorized(req: http.IncomingMessage): boolean {
  if (!WORKER_SECRET) return false;
  const header = req.headers.authorization ?? "";
  if (!header.startsWith("Bearer ")) return false;
  const token = header.slice("Bearer ".length).trim();
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(WORKER_SECRET, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

type JsonBodyResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: number; error: string };

function readJsonBody(req: http.IncomingMessage): Promise<JsonBodyResult> {
  return new Promise((resolve) => {
    const contentLength = Number(req.headers["content-length"] ?? "");
    if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
      req.resume();
      return resolve({ ok: false, status: 413, error: "Request body is too large" });
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const finish = (result: JsonBodyResult) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    req.on("data", (chunk: Buffer | string) => {
      if (settled) return;
      const buffer = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
      totalBytes += buffer.length;
      if (totalBytes > MAX_JSON_BODY_BYTES) {
        req.resume();
        finish({ ok: false, status: 413, error: "Request body is too large" });
        return;
      }
      chunks.push(buffer);
    });
    req.on("end", () => {
      if (chunks.length === 0) return finish({ ok: true, data: {} });
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return finish({ ok: false, status: 400, error: "Request body must be a JSON object" });
        }
        finish({ ok: true, data: parsed as Record<string, unknown> });
      } catch {
        finish({ ok: false, status: 400, error: "Invalid JSON body" });
      }
    });
    req.on("error", () => finish({ ok: false, status: 400, error: "Failed to read request body" }));
  });
}

function sendJson(
  res: http.ServerResponse,
  statusCode: number,
  data: unknown,
  options: { head?: boolean; headers?: Record<string, string> } = {},
) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "content-length": Buffer.byteLength(body),
    ...options.headers,
  });
  res.end(options.head ? undefined : body);
}

async function isPidAlive(pid: number): Promise<boolean> {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM means the process exists but belongs to another user.
    return (err as NodeJS.ErrnoException).code === "EPERM";
  }
}

async function acquireSingleInstanceLock(): Promise<boolean> {
  const lockPath = path.join(AUTH_BASE_DIR, ".worker.lock");

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const handle = await open(lockPath, "wx");
      try {
        await handle.writeFile(String(process.pid));
      } finally {
        await handle.close();
      }
      workerLockPath = lockPath;
      return true;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EEXIST") {
        console.error("[worker] Could not create single-instance lock:", err);
        return false;
      }

      // Another process may have just created the file and not written its
      // PID yet; give it a moment before deciding the lock is stale.
      let raw = "";
      for (let readAttempt = 0; readAttempt < 5; readAttempt += 1) {
        raw = await readFile(lockPath, "utf8").catch(() => "");
        if (raw.trim()) break;
        await sleep(100);
      }

      const pid = Number(raw.trim());
      if (Number.isInteger(pid) && pid > 0 && pid !== process.pid) {
        if (await isPidAlive(pid)) {
          console.error(
            `[worker] Another worker instance is already running (PID ${pid}). Refusing to start a second instance.`,
          );
          return false;
        }
        // Lock belongs to a dead process; clear it and retry.
        await rm(lockPath, { force: true }).catch(() => {});
        continue;
      }

      if (raw.trim()) {
        // A malformed lock from another running instance: do not stomp it.
        console.error("[worker] Existing .worker.lock is unreadable; refusing to start a second instance.");
        return false;
      }

      await sleep(200);
    }
  }

  console.error("[worker] Could not acquire single-instance lock.");
  return false;
}

async function releaseSingleInstanceLock(): Promise<void> {
  if (!workerLockPath) return;
  const lockPath = workerLockPath;
  workerLockPath = null;
  const raw = await readFile(lockPath, "utf8").catch(() => "");
  if (raw.trim() === String(process.pid)) {
    await rm(lockPath, { force: true }).catch(() => {});
  }
}

async function fetchActiveSessionUserIds(): Promise<string[] | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(`${APP_URL}/api/internal/whatsapp/active-sessions`, {
      headers: { authorization: `Bearer ${WORKER_SECRET}` },
      signal: controller.signal,
    });
    if (response.status === 503) {
      console.log("[worker] Web database not configured yet; waiting for manual connections.");
      return [];
    }
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = (await response.json()) as { userIds?: string[] };
    return data.userIds ?? [];
  } catch (err) {
    console.warn(
      "[worker] Could not fetch active sessions:",
      err instanceof Error ? err.message : String(err),
    );
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function restoreActiveSessions() {
  // The web app may boot after the worker on a fresh deployment. Retry with
  // backoff for roughly a minute, then keep polling slowly in the background.
  let attempt = 0;
  let userIds: string[] | null = null;
  while (!userIds) {
    attempt += 1;
    userIds = await fetchActiveSessionUserIds();
    if (userIds || attempt >= 10) break;
    await sleep(Math.min(2_000 * attempt, 8_000));
  }

  if (!userIds) {
    console.warn("[worker] Web app still unreachable; will retry session restore in 30s.");
    setTimeout(() => {
      void restoreActiveSessions();
    }, 30_000).unref();
    return;
  }

  if (userIds.length > 0) {
    console.log(`[worker] Restoring ${userIds.length} previously active WhatsApp session(s)...`);
    for (const userId of userIds) {
      if (existsSync(authDirForUser(userId))) {
        void connectUserSession(userId).catch((err) => {
          console.error(`[worker] Failed to restore session for user ${userId}:`, err);
        });
      }
    }
  }
}

function isValidUserId(userId: string): boolean {
  return userId.length > 0 && userId.length <= MAX_USER_ID_LENGTH && !userId.includes("/");
}

async function startServer() {
  if (!WORKER_SECRET || WORKER_SECRET.length < 32) {
    console.error(
      "[worker] WORKER_INTERNAL_SECRET (min 32 chars) is required in .env.local or environment.",
    );
    process.exitCode = 1;
    return;
  }
  if (!Number.isInteger(WORKER_PORT) || WORKER_PORT <= 0 || WORKER_PORT > 65535) {
    console.error(`[worker] Invalid WORKER_PORT: ${process.env.WORKER_PORT ?? process.env.PORT}`);
    process.exitCode = 1;
    return;
  }

  await mkdir(AUTH_BASE_DIR, { recursive: true });
  if (!(await acquireSingleInstanceLock())) {
    process.exitCode = 1;
    return;
  }

  const server = http.createServer((req, res) => {
    void handleRequest(req, res).catch((err) => {
      console.error("[worker] Unhandled request error:", err);
      if (!res.headersSent) {
        sendJson(res, 500, { error: "Internal worker error" });
      } else {
        res.end();
      }
    });
  });

  async function handleRequest(req: http.IncomingMessage, res: http.ServerResponse) {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const head = req.method === "HEAD";

    if (url.pathname === "/health") {
      if (req.method !== "GET" && !head) {
        return sendJson(res, 405, { error: "Method not allowed" }, { headers: { allow: "GET, HEAD" } });
      }
      const sessionList = Array.from(sessions.values());
      return sendJson(
        res,
        200,
        {
          ok: true,
          activeSessions: sessionList.filter((s) => s.status === "connected").length,
          trackedSessions: sessionList.length,
          uptimeSeconds: Math.round(process.uptime()),
        },
        { head },
      );
    }

    if (!isAuthorized(req)) {
      return sendJson(res, 401, { error: "Unauthorized" });
    }

    const match = url.pathname.match(/^\/sessions\/([^/]+)\/(status|connect|disconnect)$/);
    if (!match) {
      return sendJson(res, 404, { error: "Not found" });
    }

    let userId: string;
    try {
      userId = decodeURIComponent(match[1]);
    } catch {
      return sendJson(res, 400, { error: "Invalid user id" });
    }
    if (!isValidUserId(userId)) {
      return sendJson(res, 400, { error: "Invalid user id" });
    }

    const action = match[2];
    const allowedMethods = action === "status" ? "GET, HEAD" : "POST";
    if (
      (action === "status" && req.method !== "GET" && !head) ||
      (action !== "status" && req.method !== "POST")
    ) {
      return sendJson(res, 405, { error: "Method not allowed" }, { headers: { allow: allowedMethods } });
    }

    try {
      if (action === "status") {
        let session = sessions.get(userId);
        // After a worker restart, stored auth files still exist for previously
        // linked sellers. Resume the socket instead of reporting "disconnected",
        // which would otherwise overwrite the connected state in the database.
        if (!session && existsSync(authDirForUser(userId))) {
          void connectUserSession(userId).catch((err) => {
            console.error(`[worker] Failed to auto-resume session for user ${userId}:`, err);
          });
          session = sessions.get(userId);
        }
        return sendJson(res, 200, snapshotSession(session ?? getOrInitManagedSession(userId)), {
          head,
        });
      }

      if (action === "connect") {
        const body = await readJsonBody(req);
        if (!body.ok) {
          return sendJson(res, body.status, { error: body.error });
        }
        const rawPhone = body.data.phoneNumber;
        if (rawPhone !== undefined && typeof rawPhone !== "string") {
          return sendJson(res, 400, { error: "phoneNumber must be a string" });
        }
        const phoneNumber = rawPhone?.trim() || undefined;
        if (phoneNumber && phoneNumber.replace(/\D/g, "").length < 8) {
          return sendJson(res, 400, { error: "Enter a valid WhatsApp phone number with country code." });
        }
        const snapshot = await connectUserSession(userId, { phoneNumber });
        return sendJson(res, 200, snapshot);
      }

      const body = await readJsonBody(req);
      if (!body.ok) {
        return sendJson(res, body.status, { error: body.error });
      }
      if (body.data.purgePending !== undefined && typeof body.data.purgePending !== "boolean") {
        return sendJson(res, 400, { error: "purgePending must be a boolean" });
      }
      const purgePending = body.data.purgePending === true;
      if (purgePending) await purgeSellerIngest(userId);
      const snapshot = await disconnectUserSession(userId);
      return sendJson(res, 200, {
        ok: true,
        session: { ...snapshot, status: "disconnected" },
        ...(purgePending ? { pendingPurged: true } : {}),
      });
    } catch (err) {
      console.error(`[worker] Error handling ${action} for ${userId}:`, err);
      return sendJson(res, 500, {
        error: err instanceof Error ? err.message : "Worker session operation failed",
      });
    }
  }

  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      console.error(
        `[worker] Port ${WORKER_PORT} is already in use. Is another worker instance running (check PM2)?`,
      );
    } else {
      console.error("[worker] HTTP server error:", err);
    }
    void releaseSingleInstanceLock().finally(() => process.exit(1));
  });

  server.listen(WORKER_PORT, WORKER_HOST, () => {
    console.log(
      `[worker] Orderable WhatsApp worker listening on http://${WORKER_HOST}:${WORKER_PORT} (web: ${APP_URL})`,
    );
    void durableIngestQueue.list().then((entries) => {
      for (const userId of new Set(entries.map((entry) => entry.userId))) startSellerIngestDrain(userId);
    }).catch((err) => console.error("[worker] Could not recover durable ingest queue:", err));
    void restoreActiveSessions();
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[worker] Shutting down WhatsApp worker (${signal})...`);
    for (const session of sessions.values()) {
      if (session.reconnectTimer) clearTimeout(session.reconnectTimer);
      try {
        session.socket?.end(undefined);
      } catch {
        // Ignore close errors during shutdown.
      }
    }

    const forceExit = setTimeout(() => {
      console.error("[worker] Forced shutdown after timeout.");
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    server.close(() => {
      void releaseSingleInstanceLock().finally(() => process.exit(0));
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("unhandledRejection", (reason) => {
    console.error("[worker] Unhandled promise rejection:", reason);
  });
  process.on("uncaughtException", (err) => {
    console.error("[worker] Uncaught exception:", err);
  });
}

void startServer();
