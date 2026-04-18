// app/api/v1/admin/seed/route.ts
//
// POST /api/v1/admin/seed
//
// Idempotent bulk insert of the initial catalog (categories + advisor prompts)
// used by the /admin/init page. Platform-admin only. Re-runs are safe — existing
// rows matched by name are reported as "skipped" rather than duplicated.

import { NextRequest, NextResponse } from 'next/server';
import {
  authorize,
  buildServiceContext,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import { seedInitialContent } from '@/services/admin-seed.service';

export async function POST(req: NextRequest) {
  const auth = await authorize(req, { roles: PLATFORM_ADMIN_ROLES });
  if (!auth.authorized) return auth.response;

  const ctx = buildServiceContext(auth);
  if (!ctx.actorUserId) {
    return NextResponse.json(
      { error: 'User ID not found in session' },
      { status: 400 },
    );
  }

  const claims = auth.claims;
  const email = typeof claims.email === 'string' ? claims.email.trim() : '';
  const firstName =
    typeof claims.first_name === 'string' ? claims.first_name.trim() : '';
  const lastName =
    typeof claims.last_name === 'string' ? claims.last_name.trim() : '';
  const ownerName = [firstName, lastName].filter((s) => s.length > 0).join(' ');

  if (!email) {
    return NextResponse.json(
      { error: 'Session email is required to seed initial content' },
      { status: 400 },
    );
  }

  try {
    const result = await seedInitialContent(auth.config.prisma, ctx, {
      email,
      name: ownerName || email,
    });

    console.info(
      '[admin/seed] complete',
      JSON.stringify({
        categoriesCreated: result.categories.created,
        categoriesUpdated: result.categories.updated,
        promptsCreated: result.prompts.created,
        promptsUpdated: result.prompts.updated,
      }),
    );

    return NextResponse.json(result);
  } catch (err) {
    console.error('[admin/seed] failed', err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to seed initial content',
      },
      { status: 500 },
    );
  }
}
