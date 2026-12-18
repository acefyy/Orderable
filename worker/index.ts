import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "baileys";
import { Boom } from "@hapi/boom";
import QRCode from "qrcode";
import { env } from "../lib/env.js";

const authDirectory = process.env.WHATSAPP_AUTH_DIR || ".worker-auth";

async function startWorker() {
  if (!env.WORKER_INTERNAL_SECRET) {
    console.error("WORKER_INTERNAL_SECRET is not configured; worker will not start.");
    process.exitCode = 1;
    return;
  }

  const { state, saveCreds } = await useMultiFileAuthState(authDirectory);
  const { version } = await fetchLatestBaileysVersion();
  const socket = makeWASocket({
    version,
    auth: state,
    browser: Browsers.ubuntu("Orderable"),
    printQRInTerminal: false,
    markOnlineOnConnect: false,
  });

  socket.ev.on("creds.update", saveCreds);
  socket.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
    if (qr) console.log(`QR_READY ${await QRCode.toDataURL(qr)}`);
    if (connection === "open") console.log("WhatsApp worker connected.");
    if (connection === "close") {
      const statusCode = (lastDisconnect?.error as Boom | undefined)?.output?.statusCode;
      if (statusCode !== DisconnectReason.loggedOut) {
        console.log("WhatsApp worker reconnecting after disconnect.");
        setTimeout(() => void startWorker(), 2_000);
      } else {
        console.error("WhatsApp session logged out; seller must reconnect.");
      }
    }
  });

  socket.ev.on("messages.upsert", ({ messages, type }) => {
    if (type !== "notify") return;
    for (const message of messages) {
      const content = message.message?.conversation ?? message.message?.extendedTextMessage?.text;
      if (!content || message.key.fromMe || !message.key.remoteJid) continue;
      console.log("Received an incoming WhatsApp text message.");
    }
  });
}

void startWorker();
