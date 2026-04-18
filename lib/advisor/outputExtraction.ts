// lib/advisor/outputExtraction.ts
// Extract ObjectRecord data from advisor chat messages or response text.

import type { UIMessage } from "ai";
import { chatDebug } from "@/lib/chat/debug";

export type ExtractedObjectData = {
  name: string;
  fieldsJson: string;
  description: string | null;
};

const SUMMARY_BEGIN = "=== BEGIN SUMMARY ===";
const SUMMARY_END = "=== END SUMMARY ===";

/**
 * Extract description from text between === BEGIN SUMMARY === and === END SUMMARY ===
 */
function extractDescription(text: string): string | null {
  const beginIdx = text.indexOf(SUMMARY_BEGIN);
  if (beginIdx === -1) return null;
  const start = beginIdx + SUMMARY_BEGIN.length;
  const endIdx = text.indexOf(SUMMARY_END, start);
  if (endIdx === -1) return null;
  return text.slice(start, endIdx).trim() || null;
}

/** Key that matches "name" case-insensitively (e.g. name, Name, NAME). */
const NAME_KEY_LOWER = "name";

/**
 * Get the first string value from obj for a key that matches "name" case-insensitively.
 */
function getNameValueCaseInsensitive(obj: Record<string, unknown>): string | null {
  const key = Object.keys(obj).find((k) => k.toLowerCase() === NAME_KEY_LOWER);
  if (!key) return null;
  const val = obj[key];
  return typeof val === "string" ? val : null;
}

/**
 * Extract the latest JSON object from the response and a "name" key (case-insensitive).
 * Uses brace matching to handle nested objects. Returns the last valid JSON
 * object that has a key "name", "Name", "NAME", etc.
 */
function extractJsonAndName(text: string): { name: string; fieldsJson: string } | null {
  const candidates: { start: number; end: number }[] = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "{") {
      let depth = 1;
      let j = i + 1;
      while (j < text.length && depth > 0) {
        if (text[j] === "{") depth++;
        else if (text[j] === "}") depth--;
        j++;
      }
      if (depth === 0) {
        candidates.push({ start: i, end: j });
      }
    }
  }

  for (let c = candidates.length - 1; c >= 0; c--) {
    const { start, end } = candidates[c];
    const str = text.slice(start, end);
    try {
      const parsed = JSON.parse(str);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const name = getNameValueCaseInsensitive(parsed as Record<string, unknown>);
        if (name !== null && name.trim()) {
          return {
            name: String(name).trim().slice(0, 255),
            fieldsJson: str,
          };
        }
      }
    } catch {
      // ignore parse errors
    }
  }
  return null;
}

/**
 * Extract ObjectRecord fields from a single text string.
 */
function extractObjectDataFromText(text: string): ExtractedObjectData | null {
  const jsonResult = extractJsonAndName(text);
  if (!jsonResult) return null;
  const description = extractDescription(text);
  return {
    name: jsonResult.name,
    fieldsJson: jsonResult.fieldsJson,
    description,
  };
}

/**
 * Extract ObjectRecord fields from a single response text string.
 */
export function extractObjectDataFromResponse(text: string): ExtractedObjectData | null {
  return extractObjectDataFromText(text);
}

/**
 * Get plain text from a message, optionally joining text parts with no separator.
 * Streamed assistant messages may be stored as many small parts; joining with "\n" (uiMessageToText)
 * can break JSON that spans chunks. Use joinWithEmpty=true to try extraction without extra newlines.
 */
function messageToText(msg: UIMessage, joinWithEmpty: boolean): string {
  const textParts = msg.parts
    .filter((p) => p.type === "text")
    .map((p) => (typeof (p as { text?: unknown }).text === "string" ? (p as { text: string }).text : ""));
  return joinWithEmpty ? textParts.join("") : textParts.join("\n");
}

/**
 * Extract ObjectRecord fields from conversation messages (prior assistant/user messages).
 * Mirrors marketer pattern: JSON and summary are in prior turns, not the current response.
 * For messages with multiple text parts (e.g. streamed output), tries concatenating without
 * newlines so JSON split across chunks can be parsed.
 */
export function extractObjectDataFromMessages(messages: UIMessage[]): ExtractedObjectData | null {
  const relevant = messages.filter((m) => m.role === "assistant" || m.role === "user");
  let latest: ExtractedObjectData | null = null;

  for (let i = 0; i < relevant.length; i++) {
    const msg = relevant[i];
    const textPartsCount = msg.parts.filter((p) => p.type === "text").length;
    const text = messageToText(msg, false);
    let extracted = extractObjectDataFromText(text);
    let usedCompact = false;
    if (!extracted && textPartsCount > 1) {
      const compact = messageToText(msg, true);
      extracted = extractObjectDataFromText(compact);
      usedCompact = extracted != null;
    }
    if (extracted) {
      latest = extracted;
      chatDebug("[advisor/extraction] message[%d] role=%s parts=%d textLen=%d usedCompact=%s name=%s", i, msg.role, textPartsCount, text.length, usedCompact, extracted.name);
    }
  }

  if (latest === null && relevant.length > 0) {
    chatDebug("[advisor/extraction] no valid JSON with 'name' in any of %d messages", relevant.length);
    for (let i = 0; i < relevant.length; i++) {
      const msg = relevant[i];
      const text = messageToText(msg, false);
      const compact = messageToText(msg, true);
      const hasJsonNormal = extractObjectDataFromText(text) != null;
      const hasJsonCompact = text !== compact ? extractObjectDataFromText(compact) != null : false;
      chatDebug("[advisor/extraction]   [%d] role=%s parts=%d textLen=%d compactLen=%d hasJson(normal)=%s hasJson(compact)=%s", i, msg.role, msg.parts.filter((p) => p.type === "text").length, text.length, compact.length, hasJsonNormal, hasJsonCompact);
    }
  }

  return latest;
}
