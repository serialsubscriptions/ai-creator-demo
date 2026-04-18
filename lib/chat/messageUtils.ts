// lib/chat/messageUtils.ts

import type { UIMessage } from "ai";
import { BrandData } from "./types";

// Convert UIMessage -> text content
export function uiMessageToText(message: UIMessage): string {
  return message.parts
    .map((part) => {
      if (part.type === "text") return part.text;
      // Fallback for non-text parts
      return JSON.stringify(part);
    })
    .join("\n");
}

// Extract the latest valid brand JSON from assistant or user messages
export function extractBrandDataFromMessages(messages: UIMessage[]): BrandData | null {
  // Check both assistant and user messages (user messages may contain seeded JSON)
  const relevantMessages = messages.filter(
    (m) => m.role === "assistant" || m.role === "user"
  );
  let latest: BrandData | null = null;

  for (const msg of relevantMessages) {
    const text = uiMessageToText(msg);
    const matches = text.match(/\{[\s\S]*?\}/g);
    if (!matches) continue;

    for (const candidate of matches) {
      try {
        const parsed = JSON.parse(candidate);
        if (
          typeof parsed.brandName === "string" &&
          typeof parsed.description === "string" &&
          typeof parsed.targetAudience === "string"
        ) {
          const taName =
            typeof parsed.targetAudienceName === "string" &&
            parsed.targetAudienceName.trim().length > 0
              ? parsed.targetAudienceName
              : parsed.targetAudience;

          latest = {
            brandName: parsed.brandName,
            description: parsed.description,
            targetAudience: parsed.targetAudience,
            targetAudienceName: taName,
          };
        }
      } catch {
        // ignore
      }
    }
  }

  return latest;
}

// Heuristic: does a text mean "no corrections"?
export function isNoCorrectionsResponse(input: string): boolean {
  const s = input.toLowerCase();

  const noWords = [
    "no",
    "nope",
    "nothing",
    "all good",
    "looks good",
    "looks correct",
    "that's correct",
    "that's right",
    "everything is correct",
    "everything looks good",
    "everything looks correct",
    "yes that's all correct",
  ];

  return noWords.some((phrase) => s.includes(phrase));
}

// Has the user EVER said "no corrections"?
export function hasAnyNoCorrectionsMessage(messages: UIMessage[]): boolean {
  return messages.some(
    (m) => m.role === "user" && isNoCorrectionsResponse(uiMessageToText(m)),
  );
}

// Build history text and get last input + prior messages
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

// Extract brandId from user message metadata
export function getBrandIdFromMessages(msgs: UIMessage[]): number | null {
  for (const m of msgs) {
    if (m.role !== "user") continue;
    const messageWithMeta = m as UIMessage & { metadata?: unknown };
    const meta = messageWithMeta.metadata;
    if (
      meta &&
      typeof meta === "object" &&
      "brandId" in meta &&
      meta.brandId !== undefined &&
      meta.brandId !== null
    ) {
      const numeric = Number(meta.brandId);
      if (!Number.isNaN(numeric)) {
        return numeric;
      }
    }
  }
  return null;
}

// Extract currentPhase from user message metadata
export function getPhaseFromMessages(
  msgs: UIMessage[],
  defaultPhase: number = 0,
): number {
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (m.role !== "user") continue;
    const messageWithMeta = m as UIMessage & { metadata?: unknown };
    const meta = messageWithMeta.metadata;
    if (
      meta &&
      typeof meta === "object" &&
      "currentPhase" in meta &&
      meta.currentPhase !== undefined
    ) {
      const numeric = Number(meta.currentPhase);
      if (!Number.isNaN(numeric)) {
        return numeric;
      }
    }
  }
  return defaultPhase;
}

// Extract targetAudienceId from user message metadata or data parts
export function getTargetAudienceIdFromMessages(msgs: UIMessage[]): number | null {
  // First, check user message metadata for targetId
  for (const m of msgs) {
    if (m.role !== "user") continue;
    const messageWithMeta = m as UIMessage & { metadata?: unknown };
    const meta = messageWithMeta.metadata;
    if (
      meta &&
      typeof meta === "object" &&
      "targetId" in meta &&
      meta.targetId !== undefined &&
      meta.targetId !== null
    ) {
      const numeric = Number(meta.targetId);
      if (!Number.isNaN(numeric)) {
        return numeric;
      }
    }
  }

  // Fallback: check data-target-audience parts for ID
  for (const m of msgs) {
    if (!m.parts) continue;
    for (const part of m.parts as unknown[]) {
      if (
        !part ||
        typeof part !== "object" ||
        !("type" in part)
      ) {
        continue;
      }
      const partObj = part as { type: string; id?: string; data?: unknown };
      if (
        partObj.type === "data-target-audience" ||
        partObj.id?.startsWith("target-audience-")
      ) {
        const payload = partObj.data ?? partObj;
        const arrayPayload = Array.isArray(payload) ? payload : [payload];
        if (
          arrayPayload.length > 0 &&
          arrayPayload[0] &&
          typeof arrayPayload[0] === "object" &&
          "id" in arrayPayload[0]
        ) {
          const numeric = Number(arrayPayload[0].id);
          if (!Number.isNaN(numeric)) {
            return numeric;
          }
        }
      }
    }
  }

  return null;
}

// Extract the latest Target Audience Profile from Phase 2 assistant messages
// Returns the full markdown profile section, or null if not found
export function extractTargetAudienceProfileFromMessages(
  messages: UIMessage[]
): string | null {
  const assistantMessages = messages
    .filter((m) => m.role === "assistant")
    .reverse(); // Check most recent first

  for (const msg of assistantMessages) {
    const text = uiMessageToText(msg);
    
    // Look for "## Target Audience Profile —" heading
    const profileMatch = text.match(
      /##\s+Target\s+Audience\s+Profile\s+—[\s\S]*?(?=\n##\s+[^#]|$)/i
    );
    
    if (profileMatch) {
      // Extract the profile section, removing the phase complete marker if present
      let profile = profileMatch[0].trim();
      profile = profile.replace(/---PHASE-COMPLETE---\s*$/i, "").trim();
      return profile;
    }
  }

  return null;
}

