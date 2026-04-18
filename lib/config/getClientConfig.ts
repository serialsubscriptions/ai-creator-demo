"use client";

export function getClientConfig() {
  // === 1. Base App URL (browser origin is the final fallback) ===
  let baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== "undefined" ? window.location.origin : null);

  // Normalize: remove trailing slash
  if (baseUrl) {
    baseUrl = baseUrl.replace(/\/$/, "");
  }

  // === 2. API URL (fallback to `${baseUrl}/api`) ===
  let apiUrl =
    process.env.NEXT_PUBLIC_API_URL ||
    (baseUrl ? `${baseUrl}` : null);

  if (apiUrl) {
    apiUrl = apiUrl.replace(/\/$/, "");
  }

  // === 3. SSI API URL (matches your server logic) ===
  const ssiApiUrl = deriveSsiApiUrl(baseUrl);

  return {
    baseUrl,
    apiUrl,
    ssiApiUrl,
    ssiIssuerBaseUrl: ssiApiUrl
  };
}

/**
 * Client-side version of getSsiApiUrl(baseUrl)
 */
function deriveSsiApiUrl(baseUrl: string | null) {
  if (!baseUrl) return null;

  if (process.env.NEXT_PUBLIC_SSI_API_BASE_URL) {
    return process.env.NEXT_PUBLIC_SSI_API_BASE_URL.replace(/\/$/, "");
  }

  try {
    const url = new URL(baseUrl);
    const hostname = url.hostname;

    const endsWithValidDomain =
      hostname.endsWith(".cerealstackdev.com") ||
      hostname.endsWith(".cerealstackqa.com") ||
      hostname.endsWith(".cerealstack.com");

    if (!endsWithValidDomain) return null;

    // Extract subdomain
    const parts = hostname.split(".");
    if (parts.length < 3) return null;

    const subdomain = parts[parts.length - 3];
    const domain = parts.slice(-2).join(".");

    return `https://${subdomain}.${domain}`;
  } catch {
    return null;
  }
}
