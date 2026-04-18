// lib/chat/conversationState.ts

import type { UIMessage } from "ai";
import { BrandData } from "./types";
import {
  buildConversationContext,
  extractBrandDataFromMessages,
} from "./messageUtils";

export function deriveConversationState(messages: UIMessage[]): {
  conversationalMessages: UIMessage[];
  history: string;
  input: string;
  lastMessage: UIMessage | undefined;
  brandData: BrandData | null;
} {
  const {
    conversationalMessages,
    lastMessage,
    history,
    input,
  } = buildConversationContext(messages);

  const brandData = extractBrandDataFromMessages(conversationalMessages);

  return {
    conversationalMessages,
    lastMessage,
    history,
    input,
    brandData,
  };
}

