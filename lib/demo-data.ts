import type { Activity, DashboardStats, Order } from "@/lib/types";

const now = Date.now();
const minutesAgo = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

export const demoOrders: Order[] = [
  {
    id: "ord_demo_1",
    customerName: "Ayesha Khan",
    customerPhone: "+92 3XX XXX 0001",
    summary: "Two black suits in medium size for Okara Cantt delivery.",
    status: "pending",
    paymentMethod: "COD",
    confidence: 0.96,
    receivedAt: minutesAgo(8),
    deliveryAddress: "Okara Cantt",
    missingInformation: [],
    suggestedReply: null,
    items: [{ id: "item_1", itemName: "Black suit", quantity: 2, variant: "Medium" }],
    messages: [
      {
        id: "msg_1",
        content: "Assalam o alaikum, 2 black suits chahiye medium size mein. Okara Cantt delivery, COD.",
        timestamp: minutesAgo(8),
        direction: "incoming",
      },
    ],
  },
  {
    id: "ord_demo_2",
    customerName: "Hira Boutique",
    customerPhone: "+92 3XX XXX 0002",
    summary: "Three shirts requested with COD payment.",
    status: "needs_information",
    paymentMethod: "COD",
    confidence: 0.91,
    receivedAt: minutesAgo(42),
    deliveryAddress: null,
    missingInformation: ["Delivery address"],
    suggestedReply: "Please share your complete delivery address so we can process your order.",
    items: [{ id: "item_2", itemName: "Shirts", quantity: 3, variant: null }],
    messages: [
      {
        id: "msg_2",
        content: "bhai 3 shirts bhej do, payment COD.",
        timestamp: minutesAgo(42),
        direction: "incoming",
      },
    ],
  },
  {
    id: "ord_demo_3",
    customerName: "Sana Malik",
    customerPhone: "+92 3XX XXX 0003",
    summary: "One large and one medium black suit, COD.",
    status: "confirmed",
    paymentMethod: "COD",
    confidence: 0.94,
    receivedAt: minutesAgo(115),
    deliveryAddress: "Model Town, Lahore",
    missingInformation: [],
    suggestedReply: null,
    items: [
      { id: "item_3", itemName: "Black suit", quantity: 1, variant: "Large" },
      { id: "item_4", itemName: "Black suit", quantity: 1, variant: "Medium" },
    ],
    messages: [
      { id: "msg_3a", content: "2 suits chahiye.", timestamp: minutesAgo(135), direction: "incoming" },
      { id: "msg_3b", content: "Black wale.", timestamp: minutesAgo(130), direction: "incoming" },
      {
        id: "msg_3c",
        content: "1 medium 1 large. Address Model Town Lahore. COD kar dena.",
        timestamp: minutesAgo(115),
        direction: "incoming",
      },
    ],
  },
  {
    id: "ord_demo_4",
    customerName: "Mariam Aslam",
    customerPhone: "+92 3XX XXX 0004",
    summary: "Customer asked about black suit pricing.",
    status: "rejected",
    paymentMethod: null,
    confidence: 0.62,
    receivedAt: minutesAgo(180),
    deliveryAddress: null,
    missingInformation: [],
    suggestedReply: null,
    items: [{ id: "item_5", itemName: "Black suit", quantity: 1, variant: null }],
    messages: [
      {
        id: "msg_4",
        content: "Price kya hai black suit ki?",
        timestamp: minutesAgo(180),
        direction: "incoming",
      },
    ],
  },
];

export const demoStats: DashboardStats = {
  total: demoOrders.length,
  pending: demoOrders.filter((order) => order.status === "pending").length,
  needsInformation: demoOrders.filter((order) => order.status === "needs_information").length,
  confirmed: demoOrders.filter((order) => order.status === "confirmed").length,
  rejected: demoOrders.filter((order) => order.status === "rejected").length,
};

export const demoActivities: Activity[] = [
  {
    id: "activity_1",
    type: "detected",
    title: "New order detected",
    description: "Ayesha Khan · 2 black suits",
    timestamp: minutesAgo(8),
  },
  {
    id: "activity_2",
    type: "missing",
    title: "Information needed",
    description: "Hira Boutique · delivery address",
    timestamp: minutesAgo(42),
  },
  {
    id: "activity_3",
    type: "confirmed",
    title: "Order confirmed",
    description: "Sana Malik · 2 items",
    timestamp: minutesAgo(115),
  },
  {
    id: "activity_4",
    type: "rejected",
    title: "Order rejected",
    description: "Mariam Aslam · inquiry",
    timestamp: minutesAgo(180),
  },
];
