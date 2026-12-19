export type AiHistoryMessage = {
  direction: "incoming" | "outgoing";
  content: string;
  timestamp: Date;
  messageType: string;
};

export function buildAiHistory(messages: readonly AiHistoryMessage[]) {
  return [...messages]
    .filter((message) => message.messageType !== "unsupported_media")
    .reverse()
    .map((message) => ({
      direction: message.direction,
      content: message.content,
      timestamp: message.timestamp.toISOString(),
    }));
}

export function isRetryableWhatsAppMessage(messageType: string): boolean {
  return messageType !== "unsupported_media";
}
