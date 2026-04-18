// lib/ssi.ts — shared createSSI factory.
//
// This app derives `clientId` / `issuerBaseUrl` per-request from the hostname
// (multi-tenant deployments), so we keep a per-tenant cache of SSI instances
// instead of a single module-level singleton. createSSI() initialises shared
// storage + cache, so we want at most one instance per tenant config.

import { createSSI, type SSI } from '@serialsubscriptions/platform-integration';
import type { RequestConfig } from '@/lib/config/requestConfig';

type TenantConfig = Pick<
  RequestConfig,
  'ssiIssuerBaseUrl' | 'ssiRedirectUri' | 'ssiClientId'
>;

const cache = new Map<string, SSI>();

function buildStorageOpts() {
  const backend = (process.env.SSI_STORAGE_BACKEND ?? 'memory') as
    | 'redis'
    | 'postgres'
    | 'memory';
  const container = process.env.SSI_STORAGE_CONTAINER ?? 'ssi_storage';

  if (backend === 'memory') {
    return { backend, container };
  }

  return {
    backend,
    container,
    url: process.env.SSI_STORAGE_URL,
    host: process.env.SSI_STORAGE_HOST,
    port: process.env.SSI_STORAGE_PORT
      ? Number(process.env.SSI_STORAGE_PORT)
      : undefined,
    user: process.env.SSI_STORAGE_USER,
    password: process.env.SSI_STORAGE_PASSWORD,
    database: process.env.SSI_STORAGE_DATABASE,
    ssl: process.env.SSI_STORAGE_SSL === 'true',
  };
}

function buildCacheOpts() {
  const backend = (process.env.SSI_CACHE_BACKEND ?? 'memory') as
    | 'redis'
    | 'memory';
  const container = process.env.SSI_CACHE_CONTAINER ?? 'ssi';

  if (backend === 'memory') {
    return { backend, container };
  }

  return {
    backend,
    container,
    url: process.env.SSI_CACHE_URL,
    host: process.env.SSI_CACHE_HOST,
    port: process.env.SSI_CACHE_PORT
      ? Number(process.env.SSI_CACHE_PORT)
      : undefined,
    user: process.env.SSI_CACHE_USER,
    password: process.env.SSI_CACHE_PASSWORD,
    tls: process.env.SSI_CACHE_SSL === 'true',
  };
}

/**
 * Get (or lazily build) an SSI instance for the tenant described by `config`.
 *
 * Uses the request-derived issuerBaseUrl / clientId / redirectUri. Falls back
 * to environment variables for clientSecret (which is never tenant-specific
 * in this deployment).
 */
export function getSSI(config: TenantConfig): SSI {
  const issuerBaseUrl =
    config.ssiIssuerBaseUrl ?? process.env.SSI_ISSUER_BASE_URL;
  const clientId = config.ssiClientId ?? process.env.SSI_CLIENT_ID;
  const redirectUri = config.ssiRedirectUri ?? process.env.SSI_REDIRECT_URI;
  const clientSecret = process.env.SSI_CLIENT_SECRET;

  if (!issuerBaseUrl || !clientId || !clientSecret) {
    throw new Error(
      'getSSI: missing SSI configuration (issuerBaseUrl, clientId, clientSecret)',
    );
  }

  const key = `${issuerBaseUrl}|${clientId}|${redirectUri ?? ''}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const instance = createSSI({
    issuerBaseUrl,
    clientId,
    clientSecret,
    redirectUri,
    jwksPath: process.env.SSI_ISSUER_JWKS_PATH,
    storage: buildStorageOpts(),
    cache: buildCacheOpts(),
  });

  cache.set(key, instance);
  return instance;
}
