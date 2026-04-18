// lib/usage/debug.ts — env-var-gated debug logging for subscription/usage flow.
//
// Enable by setting NEXT_PUBLIC_DEBUG_SUBSCRIPTION=1 (or any truthy value) in
// your .env. NEXT_PUBLIC_ prefix means the variable is inlined for the browser
// bundle as well, so both server route handlers and client components log
// consistently.
//
// Usage:
//   import { subDebug } from "@/lib/usage/debug";
//   subDebug("fetchAICreditInfo start", { ssiApiUrl, orgId });
//
// To silence, unset NEXT_PUBLIC_DEBUG_SUBSCRIPTION (or set it to an empty
// string / "0" / "false").

const FLAG = process.env.NEXT_PUBLIC_DEBUG_SUBSCRIPTION;

function isEnabled(): boolean {
  if (!FLAG) return false;
  const v = FLAG.toLowerCase();
  return v !== '' && v !== '0' && v !== 'false' && v !== 'off';
}

const ENABLED = isEnabled();

export function subDebugEnabled(): boolean {
  return ENABLED;
}

/** Log a subscription/usage debug message when NEXT_PUBLIC_DEBUG_SUBSCRIPTION is truthy. */
export function subDebug(...args: unknown[]): void {
  if (!ENABLED) return;
  // Tag so logs are easy to grep on both server and browser consoles.
  // Stringify objects inline so copies from the browser console don't collapse
  // to "Object" (which hides the fields we actually need to see).
  const formatted = args.map((a) => {
    if (a instanceof Error) return `${a.name}: ${a.message}`;
    if (a === null || typeof a !== 'object') return String(a);
    try {
      return JSON.stringify(a, safeReplacer);
    } catch {
      return String(a);
    }
  });
  // eslint-disable-next-line no-console
  console.log('[subscription-debug]', ...formatted);
}

function safeReplacer(_key: string, value: unknown) {
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Error) return { name: value.name, message: value.message };
  return value;
}
