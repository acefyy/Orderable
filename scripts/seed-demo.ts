import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { demoSeedConfiguration } from "../lib/security/demo-seed";

for (const envFile of [".env.local", ".env"]) {
  if (existsSync(envFile) && typeof process.loadEnvFile === "function") {
    try {
      process.loadEnvFile(envFile);
    } catch {
      // Ignore malformed optional env files.
    }
  }
}

const seedConfig = demoSeedConfiguration(process.env);
process.env.DATABASE_URL = seedConfig.databaseUrl;

const { eq } = await import("drizzle-orm");
const { hashPassword } = await import("better-auth/crypto");
const { db } = await import("@/lib/db");
const {
  account,
  conversations,
  messages,
  orderEvents,
  orderItems,
  orders,
  user,
} = await import("@/lib/db/schema");

if (!db) {
  console.error("Database is not configured.");
  process.exit(1);
}

const DEMO_EMAIL = seedConfig.email;
const DEMO_PASSWORD = seedConfig.password;
const DEMO_NAME = "Demo Seller";

function minutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * 60_000);
}

type SeedOrder = {
  chatId: string;
  customerName: string;
  customerPhone: string;
  status: "pending" | "needs_information" | "confirmed" | "rejected";
  summary: string;
  paymentMethod: string | null;
  deliveryAddress: string | null;
  missingInformation: string[];
  suggestedReply: string | null;
  confidence: number;
  rejectionReason?: string | null;
  ageMinutes: number;
  items: Array<{ itemName: string; quantity: number; variant: string | null; notes: string | null }>;
  messages: Array<{ direction: "incoming" | "outgoing"; content: string; minutesAgo: number }>;
};

const SEED_ORDERS: SeedOrder[] = [
  {
    chatId: "demo-923004512890@s.whatsapp.net",
    customerName: "Ayesha Khan",
    customerPhone: "+923004512890",
    status: "confirmed",
    summary: "Customer ordered 2 medium black lawn suits with COD delivery to Okara Cantt.",
    paymentMethod: "cod",
    deliveryAddress: "House 12, Street 4, Okara Cantt, Okara",
    missingInformation: [],
    suggestedReply: null,
    confidence: 0.94,
    ageMinutes: 180,
    items: [
      { itemName: "Black lawn suit", quantity: 2, variant: "Medium", notes: null },
    ],
    messages: [
      {
        direction: "incoming",
        content: "Assalam o alaikum, 2 black suits chahiye medium size mein. Okara Cantt delivery, COD.",
        minutesAgo: 200,
      },
      {
        direction: "outgoing",
        content: "Walaikum salam! Confirm kar rahe hain: 2 medium black lawn suits, COD, Okara Cantt.",
        minutesAgo: 190,
      },
      { direction: "incoming", content: "Jee bilkul theek hai.", minutesAgo: 180 },
    ],
  },
  {
    chatId: "demo-923217789012@s.whatsapp.net",
    customerName: "Hira Boutique",
    customerPhone: "+923217789012",
    status: "needs_information",
    summary: "Customer wants 3 large cotton shirts with COD payment but has not shared an address.",
    paymentMethod: "cod",
    deliveryAddress: null,
    missingInformation: ["Delivery address"],
    suggestedReply:
      "Shukriya! Please share your complete delivery address (house, street, area, city) so we can confirm your 3 large cotton shirts.",
    confidence: 0.86,
    ageMinutes: 95,
    items: [{ itemName: "Cotton shirt", quantity: 3, variant: "Large", notes: null }],
    messages: [
      {
        direction: "incoming",
        content: "bhai 3 cotton shirts bhej do large size, payment COD.",
        minutesAgo: 95,
      },
    ],
  },
  {
    chatId: "demo-923015567890@s.whatsapp.net",
    customerName: "Sana Malik",
    customerPhone: "+923015567890",
    status: "pending",
    summary: "Customer modified her order to 1 medium and 1 large suit, paying via EasyPaisa, delivery in Model Town Lahore.",
    paymentMethod: "easypaisa",
    deliveryAddress: "Model Town, Lahore",
    missingInformation: [],
    suggestedReply: null,
    confidence: 0.91,
    ageMinutes: 40,
    items: [
      { itemName: "Embroidered suit", quantity: 1, variant: "Medium", notes: null },
      { itemName: "Embroidered suit", quantity: 1, variant: "Large", notes: null },
    ],
    messages: [
      {
        direction: "incoming",
        content: "Actually 1 medium aur 1 large kar dein, payment EasyPaisa kar dungi. Address Model Town Lahore.",
        minutesAgo: 45,
      },
      { direction: "outgoing", content: "Noted, updating your order.", minutesAgo: 40 },
    ],
  },
  {
    chatId: "demo-923459811223@s.whatsapp.net",
    customerName: "Bilal Ahmed",
    customerPhone: "+923459811223",
    status: "rejected",
    summary: "Customer asked about the price of a black lawn suit and delivery time without placing an order.",
    paymentMethod: null,
    deliveryAddress: null,
    missingInformation: [],
    suggestedReply: "The black lawn suit is Rs. 4,500 with 3–4 day delivery across Pakistan.",
    confidence: 0.78,
    rejectionReason: "Price inquiry only",
    ageMinutes: 420,
    items: [],
    messages: [
      {
        direction: "incoming",
        content: "Price kya hai black lawn suit ki aur delivery kitne din mein hoti hai?",
        minutesAgo: 425,
      },
    ],
  },
  {
    chatId: "demo-923339011223@s.whatsapp.net",
    customerName: "Mariam Aslam",
    customerPhone: "+923339011223",
    status: "needs_information",
    summary: "Customer requested cancellation of her previous order and needs seller confirmation.",
    paymentMethod: "cod",
    deliveryAddress: "Gulberg III, Lahore",
    missingInformation: ["Seller review for cancellation"],
    suggestedReply:
      "We received your cancellation request. Please confirm if you want us to cancel your order.",
    confidence: 0.88,
    ageMinutes: 20,
    items: [{ itemName: "Chiffon dupatta", quantity: 1, variant: "Ivory", notes: null }],
    messages: [
      { direction: "incoming", content: "Jo kal order diya tha woh cancel kar dein please.", minutesAgo: 20 },
    ],
  },
];

const existing = await db.select({ id: user.id }).from(user).where(eq(user.email, DEMO_EMAIL)).limit(1);
if (existing[0]) {
  throw new Error("The development demo account already exists. No existing account or data was changed.");
}

const userId = randomUUID();
await db.insert(user).values({
  id: userId,
  name: DEMO_NAME,
  email: DEMO_EMAIL,
  emailVerified: true,
});
await db.insert(account).values({
  id: randomUUID(),
  accountId: userId,
  providerId: "credential",
  userId,
  password: await hashPassword(DEMO_PASSWORD),
});

for (const [index, seed] of SEED_ORDERS.entries()) {
  const conversationId = randomUUID();
  const orderId = randomUUID();
  const lastMessageAt = minutesAgo(seed.ageMinutes);

  await db.insert(conversations).values({
    id: conversationId,
    userId,
    chatId: seed.chatId,
    customerName: seed.customerName,
    customerPhone: seed.customerPhone,
    lastMessageAt,
  });

  if (seed.messages.length > 0) {
    await db.insert(messages).values(
      seed.messages.map((message, messageIndex) => ({
        userId,
        conversationId,
        whatsappMessageId: `seed_${index}_${messageIndex}_${randomUUID().slice(0, 8)}`,
        direction: message.direction,
        messageType: "text",
        content: message.content,
        timestamp: minutesAgo(message.minutesAgo),
        processingStatus: "processed" as const,
      })),
    );
  }

  const createdAt = minutesAgo(seed.ageMinutes + 5);
  await db.insert(orders).values({
    id: orderId,
    userId,
    conversationId,
    status: seed.status,
    customerName: seed.customerName,
    customerPhone: seed.customerPhone,
    deliveryAddress: seed.deliveryAddress,
    paymentMethod: seed.paymentMethod,
    confidence: seed.confidence,
    aiSummary: seed.summary,
    suggestedReply: seed.suggestedReply,
    missingInformation: seed.missingInformation,
    lastMessageAt,
    createdAt,
    updatedAt: lastMessageAt,
    confirmedAt: seed.status === "confirmed" ? minutesAgo(seed.ageMinutes - 10) : null,
    rejectedAt: seed.status === "rejected" ? minutesAgo(seed.ageMinutes - 10) : null,
    rejectionReason: seed.rejectionReason ?? null,
  });

  if (seed.items.length > 0) {
    await db.insert(orderItems).values(
      seed.items.map((item) => ({
        orderId,
        itemName: item.itemName,
        quantity: item.quantity,
        variant: item.variant,
        notes: item.notes,
      })),
    );
  }

  await db.insert(orderEvents).values({
    userId,
    orderId,
    eventType:
      seed.status === "confirmed"
        ? "confirmed"
        : seed.status === "rejected"
          ? "rejected"
          : seed.status === "needs_information"
            ? "needs_information"
            : "detected",
    newValue: { status: seed.status, confidence: seed.confidence, seed: true },
    description: `${seed.customerName} · ${seed.summary}`,
    createdAt: minutesAgo(seed.ageMinutes),
  });
}

console.log(`Seeded ${SEED_ORDERS.length} demo orders.`);
console.log(`Sign in with email: ${DEMO_EMAIL}`);
console.log("Use the unique password supplied in SEED_DEMO_PASSWORD.");
process.exit(0);
