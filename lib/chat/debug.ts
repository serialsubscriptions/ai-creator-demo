// lib/chat/debug.ts — env-var-gated debug logging for chat / advisor flow.
//
// Enable by setting NEXT_PUBLIC_DEBUG_CHAT=1 (or any truthy value) in your
// .env. When off, `chatDebug(...)` is a no-op so the production console stays
// clean. Genuine errors still go through `console.error` unconditionally;
// these helpers are only for verbose flow/trace logs.
//
// Usage:
//   import { chatDebug } from "@/lib/chat/debug";
//   chatDebug("[advisor/chat]", "promptId=%d responseLength=%d", id, len);
//
// To silence, unset NEXT_PUBLIC_DEBUG_CHAT (or set it to an empty
// string / "0" / "false" / "off").

const FLAG = process.env.NEXT_PUBLIC_DEBUG_CHAT;

function isEnabled(): boolean {
  if (!FLAG) return false;
  const v = FLAG.toLowerCase();
  return v !== '' && v !== '0' && v !== 'false' && v !== 'off';
}

const ENABLED = isEnabled();

export function chatDebugEnabled(): boolean {
  return ENABLED;
}

/**
 * Log a chat/advisor debug message when NEXT_PUBLIC_DEBUG_CHAT is truthy.
 * Pass a tag as the first arg (e.g. "[advisor/chat]") plus any values;
 * printf-style format strings are passed through unchanged so existing
 * `console.warn("%d", n)` call sites convert one-to-one.
 */
export function chatDebug(...args: unknown[]): void {
  if (!ENABLED) return;
  // eslint-disable-next-line no-console
  console.warn(...(args as [unknown, ...unknown[]]));
}
