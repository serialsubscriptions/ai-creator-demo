// lib/auth/requireAuth.ts — project-wide auth helpers built on ssi.session().requireAuth().
//
// Project rules:
//  • Reads (GET / list / view) — any authenticated role.
//  • Writes (POST/PUT/PATCH/DELETE) — platform_admin, admin, owner, or member.
//  • `readonly` and `billing` are read-only throughout the application.
//  • An organization (`organization_id` claim) is required for every operation.

import { NextResponse } from 'next/server';
import {
  sessionRoles,
  type SessionAuthResult,
} from '@serialsubscriptions/platform-integration';
import { getRequestConfig, type RequestConfig } from '@/lib/config/requestConfig';
import { getSSI } from '@/lib/ssi';

/** Roles allowed to perform any read (everyone authenticated). */
export const READ_ROLES: readonly string[] = sessionRoles.allRoles;

/** Roles allowed to perform create/update/delete. */
export const WRITE_ROLES: readonly string[] = [
  'platform_admin',
  ...sessionRoles.userWriteRoles, // member, owner, admin
];

/** Roles for platform-admin-only operations (e.g. category management). */
export const PLATFORM_ADMIN_ROLES: readonly string[] = ['platform_admin'];

/** Extract the role list from session claims (handles array or string). */
export function getRoles(claims: Record<string, unknown>): string[] {
  const roles = claims.roles;
  if (Array.isArray(roles)) return roles.filter((r): r is string => typeof r === 'string');
  if (typeof roles === 'string') return [roles];
  return [];
}

/** True when the verified session claims include the `platform_admin` role. */
export function isPlatformAdmin(claims: Record<string, unknown>): boolean {
  return getRoles(claims).includes('platform_admin');
}

/** True when the verified session claims include any of the given roles. */
export function hasAnyRole(
  claims: Record<string, unknown>,
  roles: readonly string[],
): boolean {
  const claimed = getRoles(claims);
  return roles.some((r) => claimed.includes(r));
}

export type AuthorizedSession = Extract<SessionAuthResult, { authorized: true }>;

export type AuthFailure = {
  authorized: false;
  response: NextResponse;
};

export type AuthOutcome =
  | (AuthorizedSession & { config: RequestConfig })
  | AuthFailure;

type Options = {
  /** Roles permitted. Defaults to READ_ROLES. */
  roles?: readonly string[];
  /** Defaults to true — every operation in this app needs an organization. */
  requireOrganization?: boolean;
};

/**
 * Authenticate + authorize an API request.
 *
 * Returns either `{ authorized: true, sessionId, claims, config }` for handlers
 * to use, or `{ authorized: false, response }` with a ready-to-return JSON
 * error response.
 */
export async function authorize(
  req: Request,
  opts: Options = {},
): Promise<AuthOutcome> {
  const config = await getRequestConfig(req);
  const ssi = getSSI(config);
  const session = ssi.session(req);

  const result = await session.requireAuth({
    roles: [...(opts.roles ?? READ_ROLES)],
    requireOrganization: opts.requireOrganization ?? true,
  });

  if (!result.authorized) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          error: reasonToMessage(result.reason),
          reason: result.reason,
        },
        { status: result.status },
      ),
    };
  }

  return { ...result, config };
}

/**
 * Server-component variant of `authorize` — accepts the `Headers` object
 * returned by `next/headers#headers()`, so pages can run the same auth check
 * as API routes without faking a Request.
 *
 * Returns the same `AuthOutcome` shape; on failure the caller is expected to
 * `redirect('/api/v1/auth/login')` (when `reason === 'no_session'`) or render
 * a Forbidden view.
 */
export type PageAuthFailure = {
  authorized: false;
  reason: 'no_session' | 'no_claims' | 'missing_role' | 'no_organization' | 'missing_claim';
  status: 401 | 403;
  config: RequestConfig;
};

export type PageAuthOutcome =
  | (AuthorizedSession & { config: RequestConfig })
  | PageAuthFailure;

export async function authorizeFromHeaders(
  hdrs: Headers,
  opts: Options = {},
): Promise<PageAuthOutcome> {
  const config = await getRequestConfig(hdrs);
  const ssi = getSSI(config);
  const session = ssi.session(hdrs.get('cookie'));

  const result = await session.requireAuth({
    roles: [...(opts.roles ?? READ_ROLES)],
    requireOrganization: opts.requireOrganization ?? true,
  });

  if (!result.authorized) {
    return { ...result, config };
  }

  return { ...result, config };
}

function reasonToMessage(reason: string): string {
  switch (reason) {
    case 'no_session':
      return 'Unauthorized';
    case 'no_claims':
      return 'Invalid or expired session';
    case 'missing_role':
      return 'Forbidden';
    case 'no_organization':
      return 'Organization is required';
    case 'missing_claim':
      return 'Required claim missing';
    default:
      return 'Unauthorized';
  }
}

/**
 * Service-context shape used by the domain service layer.
 * Built from the verified session claims.
 */
export type ServiceContext = {
  orgId: number;
  actorUserId: number;
  role: 'platform_admin' | 'user';
};

/**
 * Build a service context from an authorized-session result. The caller knows
 * `requireOrganization: true` was enforced, so `organization_id` is a positive
 * integer.
 */
export function buildServiceContext(result: AuthorizedSession): ServiceContext {
  const claims = result.claims;
  const orgId = Number(claims.organization_id);
  const actorUserId = Number(claims.account_id ?? 0);

  return {
    orgId: Number.isFinite(orgId) ? orgId : 0,
    actorUserId: Number.isFinite(actorUserId) ? actorUserId : 0,
    role: isPlatformAdmin(claims) ? 'platform_admin' : 'user',
  };
}
