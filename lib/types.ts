export type OrderStatus = "pending" | "needs_information" | "confirmed" | "rejected";

export type WhatsAppConnectionStatus =
  | "disconnected"
  | "connecting"
  | "qr_ready"
  | "connected"
  | "reconnecting"
  | "error";

export type SellerUser = {
  id: string;
  name: string;
  image?: string | null;
};

export type OrderItem = {
  id: string;
  productId?: string | null;
  itemName: string;
  quantity: number;
  variant: string | null;
  notes: string | null;
};

export type Product = {
  id: string;
  name: string;
  sku: string | null;
  category: string | null;
  price: number | null;
  stock: number | null;
  variants: string[];
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProductWithStats = Product & {
  totalUnitsOrdered: number;
  confirmedUnits: number;
  orderCount: number;
  revenue: number;
};

export type ConversationMessage = {
  id: string;
  content: string;
  timestamp: string;
  direction: "incoming" | "outgoing";
  messageType?: string;
};

export type OrderEventItem = {
  id: string;
  eventType: string;
  description: string;
  createdAt: string;
};

export type Order = {
  id: string;
  conversationId: string;
  customerName: string;
  customerPhone: string;
  summary: string;
  status: OrderStatus;
  paymentMethod: string | null;
  confidence: number;
  receivedAt: string;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  deliveryAddress: string | null;
  missingInformation: string[];
  suggestedReply: string | null;
  items: OrderItem[];
  messages: ConversationMessage[];
  events: OrderEventItem[];
};

export type DashboardStats = {
  total: number;
  pending: number;
  needsInformation: number;
  confirmed: number;
  rejected: number;
};

export type DailyActivityPoint = {
  date: string;
  label: string;
  count: number;
  previousCount: number;
};

export type DashboardAnalytics = {
  periodOrderCount: number;
  topItems: Array<{
    itemName: string;
    units: number;
    orderCount: number;
  }>;
  paymentMethods: Array<{
    method: string;
    count: number;
    share: number;
  }>;
  confidence: {
    average: number;
    high: number;
    medium: number;
    low: number;
    lowCount: number;
  };
};

export type Activity = {
  id: string;
  orderId: string;
  type: "detected" | "confirmed" | "updated" | "rejected" | "missing";
  title: string;
  description: string;
  timestamp: string;
};

export type WhatsAppSessionInfo = {
  id: string;
  connectionStatus: WhatsAppConnectionStatus;
  phoneNumber: string | null;
  displayName: string | null;
  qrCode: string | null;
  pairingCode: string | null;
  lastError: string | null;
  autoMonitorNewChats: boolean;
  lastConnectedAt: string | null;
  monitoredChatsCount: number;
  totalChatsCount: number;
};

export type MonitoredChatInfo = {
  id: string;
  chatId: string;
  contactName: string | null;
  phoneNumber: string | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
  isMonitored: boolean;
};

export type DashboardPayload = {
  stats: DashboardStats;
  dailyActivity: DailyActivityPoint[];
  analytics: DashboardAnalytics;
  orders: Order[];
  activities: Activity[];
  whatsapp: WhatsAppSessionInfo;
};

export type ReturnReason =
  | "size_exchange"
  | "damaged_item"
  | "refused_cod"
  | "wrong_item"
  | "other";

export type ReturnStatus =
  | "requested"
  | "approved"
  | "received"
  | "resolved"
  | "rejected";

export type OrderReturn = {
  id: string;
  orderId: string | null;
  productId: string | null;
  customerName: string;
  customerPhone: string;
  itemName: string;
  quantity: number;
  variant: string | null;
  exchangeVariant: string | null;
  reason: ReturnReason;
  status: ReturnStatus;
  restockItem: boolean;
  restockedAt: string | null;
  refundAmount: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};
