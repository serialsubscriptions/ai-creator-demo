// lib/chat/tokenLogging.ts

import { reportUsageEvent } from "@/lib/usage/reportUsageEvent";

// Rough token estimate: ~4 characters per token
export function estimateTokens(text: string): number {
  if (!text) return 0;
  const cleaned = text.replace(/\s+/g, " ").trim();
  const charCount = cleaned.length;
  return Math.max(1, Math.round(charCount / 4));
}

export async function countTokensForAggregate({
  req,
  aggregateId,
  aggregateName,
  conversationalText,
  responseText,
}: {
  req: Request;
  aggregateId: number | string;
  aggregateName: string;
  conversationalText: string;
  responseText: string;
}) {
  const totalTokens = estimateTokens(conversationalText + responseText);

  const headLen = 120;
  const tailLen = 120;

  const sentHead = conversationalText.slice(0, headLen);
  const sentTail =
    conversationalText.length > tailLen
      ? conversationalText.slice(-tailLen)
      : "";

  const msgsSent = sentTail ? `${sentHead} … ${sentTail}` : sentHead;

  const receivedClipLen = 180;
  const msgsReceived =
    responseText.length > receivedClipLen
      ? responseText.slice(0, receivedClipLen) + "…"
      : responseText;

  const creditsUsed = Number((Number(totalTokens) / 100).toFixed(2));

  await reportUsageEvent({
    req,
    limitName: "AICredits",
    amount: creditsUsed,
    aggregateId,
    aggregateName,
    metadata: {
      msgsSent,
      msgsReceived,
      totalTokens,
    },
  });
}

/** Convenience wrapper for brand chat usage reporting. */
export async function countTotalTokens({
  req,
  brandId,
  conversationalText,
  responseText,
}: {
  req: Request;
  brandId: number;
  conversationalText: string;
  responseText: string;
}) {
  return countTokensForAggregate({
    req,
    aggregateId: brandId,
    aggregateName: `Brand ${brandId}`,
    conversationalText,
    responseText,
  });
}
