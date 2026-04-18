// lib/objects/auth.ts — server-component auth helper for object pages.
//
// Wraps the project-wide `authorizeFromHeaders()` to return an
// ObjectServiceContext compatible with `getObjectRecordById` etc.
//
// Project rule: an organization is required for every operation, including
// platform_admins. Pass roles=READ_ROLES for view pages, WRITE_ROLES for
// edit/create.

import {
  authorizeFromHeaders,
  buildServiceContext,
  isPlatformAdmin,
  READ_ROLES,
} from '@/lib/auth/requireAuth';
import type { ObjectServiceContext } from '@/services/object.service';
import type { RequestConfig } from '@/lib/config/requestConfig';

export type ObjectAuthResult =
  | {
      allowed: true;
      ctx: ObjectServiceContext;
      isPlatformAdmin: boolean;
      config: RequestConfig;
    }
  | { allowed: false; reason: 'unauthorized' | 'forbidden' | 'no_org' };

export async function getObjectAuth(
  hdrs: Headers,
  opts: { roles?: readonly string[] } = {},
): Promise<ObjectAuthResult> {
  const result = await authorizeFromHeaders(hdrs, {
    roles: opts.roles ?? READ_ROLES,
  });

  if (!result.authorized) {
    if (result.reason === 'no_session' || result.reason === 'no_claims') {
      return { allowed: false, reason: 'unauthorized' };
    }
    if (result.reason === 'no_organization') {
      return { allowed: false, reason: 'no_org' };
    }
    return { allowed: false, reason: 'forbidden' };
  }

  const ctx = buildServiceContext(result);
  return {
    allowed: true,
    ctx,
    isPlatformAdmin: isPlatformAdmin(result.claims),
    config: result.config,
  };
}
