// lib/advisor/conversationState.ts
// Derive conversation state for advisor chat.

import type { UIMessage } from "ai";
import { buildConversationContext } from "@/lib/chat/messageUtils";

export function deriveAdvisorConversationState(messages: UIMessage[]): {
  conversationalMessages: UIMessage[];
  history: string;
  input: string;
} {
  const { conversationalMessages, history, input } =
    buildConversationContext(messages);
  return { conversationalMessages, history, input };
}
