// lib/config/requestConfig.ts

import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function getBaseApiUrl(req: Request): string | null {
  return process.env.NEXT_PUBLIC_API_URL || getBaseUrl(req);
}

/**
 * `x-forwarded-host` / `x-forwarded-proto` can legitimately be comma-separated
 * lists when the request passes through multiple proxies (each one appends
 * its own value). We want the client-facing value, which by convention is
 * the first entry in the list.
 */
function firstHeaderValue(value: string | null): string | null {
  if (!value) return null;
  const first = value.split(",")[0].trim();
  return first || null;
}

/**
 * Get the base URL from request headers or environment
 */
function getBaseUrl(req: Request): string | null {
  // Determine protocol (prioritize forwarded)
  const proto =
    firstHeaderValue(req.headers.get("x-forwarded-proto")) || "https";

  // Hierarchy for baseUrl
  let baseUrl = process.env.NEXT_PUBLIC_APP_URL;

  if (!baseUrl) {
    const forwardedHost = firstHeaderValue(
      req.headers.get("x-forwarded-host"),
    );
    if (forwardedHost) {
      baseUrl = `${proto}://${forwardedHost}`;
    } else {
      const origin = firstHeaderValue(req.headers.get("origin"));
      if (origin) {
        baseUrl = origin;
      } else {
        const host = firstHeaderValue(req.headers.get("host"));
        const hostWithoutPort = host ? host.split(":")[0] : undefined;
        if (hostWithoutPort) {
          baseUrl = `${proto}://${hostWithoutPort}`;
        }
      }
    }
  }

  return baseUrl || null;
}

function getSsiClientId(baseUrl: string): string | null {
  if ( process.env.SSI_CLIENT_ID ) { return process.env.SSI_CLIENT_ID; }
  // using URL, normalize the baseUrl to remove the trailing slash
  const url = new URL(baseUrl);
  url.pathname = url.pathname.replace(/\/$/, '');
  const hostname = url.hostname;
  // if hostname ends with cerealstackdev.com
  if (hostname.endsWith('.cerealstackdev.com') || hostname.endsWith('.cerealstackqa.com') || hostname.endsWith('.cerealstack.com')) {
    // get the subdomain from the hostname
    const domainParts = hostname.split('.');
    // subdomain is the third from last part
    const subdomain = domainParts[domainParts.length - 3];

    return subdomain;
  }

  return null;
}

function getIssuerBaseUrl(baseUrl: string): string | null {
    return process.env.SSI_ISSUER_BASE_URL || getSsiApiUrl(baseUrl);
}

/**
 * Get the SSI API Url from the request headers or environment
 */
function getSsiApiUrl(baseUrl: string): string | null {
  if ( process.env.SSI_API_BASE_URL ) { return process.env.SSI_API_BASE_URL; }
  
  // using URL, normalize the baseUrl to remove the trailing slash
  const url = new URL(baseUrl);
  url.pathname = url.pathname.replace(/\/$/, '');
  const hostname = url.hostname;
  // if hostname ends with cerealstackdev.com
  if (hostname.endsWith('.cerealstackdev.com') || hostname.endsWith('.cerealstackqa.com') || hostname.endsWith('.cerealstack.com')) {
    // get the subdomain from the hostname
    const domainParts = hostname.split('.');
    // subdomain is the third from last part
    const subdomain = domainParts[domainParts.length - 3];
    const domain = domainParts[domainParts.length - 2] + '.' + domainParts[domainParts.length - 1];
    return `https://${subdomain}.${domain}`;
  }

  return null;
}

function getSsiRedirectUri(baseUrl: string): string | null {
  return process.env.SSI_REDIRECT_URI || `${baseUrl}/api/v1/auth/callback`;
}

// Type definition for the return value
export type RequestConfig = {
  baseUrl: string | null;
  apiUrl: string | null;
  ssiApiUrl: string | null;
  ssiIssuerBaseUrl: string | null;
  ssiRedirectUri: string | null;
  ssiClientId: string | null;
  dbUrl: string;
  prisma: PrismaClient;
};

// --- Overloads ---------------------------------------------------

// Overload signatures now return Promise<RequestConfig>
export function getRequestConfig(req: Request): Promise<RequestConfig>;
export function getRequestConfig(headers: Headers): Promise<RequestConfig>;

// Implementation wrapper
export async function getRequestConfig(
  arg: Request | Headers
): Promise<RequestConfig> {
  if (arg instanceof Headers) {
    // Create a minimal Request object so existing logic remains unchanged
    const fakeRequest = new Request('http://local', { headers: arg });
    return _getRequestConfig(fakeRequest);
  }

  return _getRequestConfig(arg);
}

// Internal function containing your original logic
async function _getRequestConfig(req: Request): Promise<RequestConfig> {
  // `getBaseUrl` already sanitises comma-separated proxy headers. `apiUrl`
  // falls back to the same value when NEXT_PUBLIC_API_URL is unset, so every
  // URL field below is guaranteed to be a single, parseable URL.
  const baseUrl = getBaseUrl(req);
  const dbUrl = process.env.DATABASE_URL || 'file:./data.db';

  const prisma =
    globalForPrisma.prisma ??
    new PrismaClient({
      datasources: {
        db: {
          url: dbUrl,
        },
      },
    });

  if (!globalForPrisma.prisma && process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = prisma;
  }

  const config: RequestConfig = {
    baseUrl: baseUrl,
    apiUrl: getBaseApiUrl(req),
    ssiApiUrl: getSsiApiUrl(baseUrl || ''),
    ssiIssuerBaseUrl: getIssuerBaseUrl(baseUrl || ''),
    ssiRedirectUri: getSsiRedirectUri(baseUrl || ''),
    ssiClientId: getSsiClientId(baseUrl || ''),
    dbUrl: dbUrl,
    prisma: prisma,
  };

  return config;
}