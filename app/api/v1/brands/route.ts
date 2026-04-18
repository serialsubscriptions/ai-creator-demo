// app/api/v1/brands/route.ts

import { NextRequest, NextResponse } from 'next/server';
import {
  authorize,
  buildServiceContext,
  READ_ROLES,
  WRITE_ROLES,
} from '@/lib/auth/requireAuth';
import { checkSubscriptionStatus } from '@/lib/usage/checkSubscriptionStatus';

// GET /api/v1/brands  → list brands. Any authenticated role with an organization.
export async function GET(req: NextRequest) {
  const auth = await authorize(req, { roles: READ_ROLES });
  if (!auth.authorized) return auth.response;

  const { config } = auth;
  const { orgId } = buildServiceContext(auth);

  const brands = await config.prisma.brand.findMany({
    where: { orgId },
    orderBy: { id: 'asc' },
  });

  return NextResponse.json(brands);
}

// POST /api/v1/brands  → create brand
// Body: { name: string, description?: string }
// Requires platform_admin, admin, owner, or member.
export async function POST(req: NextRequest) {
  const auth = await authorize(req, { roles: WRITE_ROLES });
  if (!auth.authorized) return auth.response;

  const { config } = auth;
  const cookieHeader = req.headers.get('cookie');
  const isSubscriptionActive = await checkSubscriptionStatus(config, cookieHeader);
  if (!isSubscriptionActive) {
    return NextResponse.json(
      { error: 'Unauthorized: Active subscription required' },
      { status: 401 },
    );
  }

  const ctx = buildServiceContext(auth);
  if (!ctx.actorUserId) {
    return NextResponse.json(
      { error: 'User ID not found in session' },
      { status: 400 },
    );
  }

  try {
    const body = await req.json();

    if (!body.name) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 });
    }

    const brand = await config.prisma.brand.create({
      data: {
        userId: ctx.actorUserId,
        orgId: ctx.orgId,
        name: body.name,
        description: body.description ?? null,
      },
    });

    return NextResponse.json(brand, { status: 201 });
  } catch (err) {
    console.error('Error creating brand:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
