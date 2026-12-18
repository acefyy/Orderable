export type OrderStatus = "pending" | "needs_information" | "confirmed" | "rejected";

export type OrderItem = {
  id: string;
  itemName: string;
  quantity: number;
  variant: string | null;
};

export type ConversationMessage = {
  id: string;
  content: string;
  timestamp: string;
  direction: "incoming" | "outgoing";
};

export type Order = {
  id: string;
  customerName: string;
  customerPhone: string;
  summary: string;
  status: OrderStatus;
  paymentMethod: string | null;
  confidence: number;
  receivedAt: string;
  deliveryAddress: string | null;
  missingInformation: string[];
  suggestedReply: string | null;
  items: OrderItem[];
  messages: ConversationMessage[];
};

export type DashboardStats = {
  total: number;
  pending: number;
  needsInformation: number;
  confirmed: number;
  rejected: number;
};

export type Activity = {
  id: string;
  type: "detected" | "confirmed" | "updated" | "rejected" | "missing";
  title: string;
  description: string;
  timestamp: string;
};
