// lib/advisor/messageUtils.ts
// Utilities for advisor chat message handling.

import type { UIMessage } from "ai";

/** Convert UIMessage -> text content */
export function uiMessageToText(message: UIMessage): string {
  return message.parts
    .map((part) => {
      if (part.type === "text") return (part as { text: string }).text;
      return JSON.stringify(part);
    })
    .join("\n");
}

/** Build history text and get last input + prior messages */
export function buildConversationContext(messages: UIMessage[]) {
  const conversationalMessages = messages.filter(
    (m) => m.role === "user" || m.role === "assistant",
  );

  const lastMessage =
    conversationalMessages[conversationalMessages.length - 1];

  const previousMessages = conversationalMessages.slice(
    0,
    conversationalMessages.length - 1,
  );

  const history = previousMessages
    .map((m) => {
      const speaker = m.role === "user" ? "User" : "Assistant";
      return `${speaker}: ${uiMessageToText(m)}`;
    })
    .join("\n");

  const input = lastMessage ? uiMessageToText(lastMessage) : "";

  return {
    conversationalMessages,
    lastMessage,
    history,
    input,
  };
}
