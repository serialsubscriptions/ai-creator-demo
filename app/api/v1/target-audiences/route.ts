// app/api/v1/target-audiences/route.ts

import { NextRequest, NextResponse } from 'next/server';
import {
  authorize,
  buildServiceContext,
  READ_ROLES,
  WRITE_ROLES,
} from '@/lib/auth/requireAuth';
import { checkSubscriptionStatus } from '@/lib/usage/checkSubscriptionStatus';

/**
 * GET /api/v1/target-audiences
 *
 * List all TargetAudiences for the caller's organization.
 * Optional query params:
 *   - brandId: number (filter results to a single brand)
 */
export async function GET(req: NextRequest) {
  const auth = await authorize(req, { roles: READ_ROLES });
  if (!auth.authorized) return auth.response;

  const { orgId } = buildServiceContext(auth);

  const { searchParams } = new URL(req.url);
  const brandIdParam = searchParams.get('brandId');

  let brandId: number | undefined;
  if (brandIdParam !== null) {
    const parsed = Number(brandIdParam);
    if (!Number.isInteger(parsed)) {
      return NextResponse.json(
        { error: 'Invalid brandId parameter' },
        { status: 400 },
      );
    }
    brandId = parsed;
  }

  const where: { orgId: number; brandId?: number } = { orgId };
  if (brandId !== undefined) where.brandId = brandId;

  try {
    const targetAudiences = await auth.config.prisma.targetAudience.findMany({
      where,
      orderBy: { id: 'asc' },
    });
    return NextResponse.json(targetAudiences);
  } catch (err) {
    console.error('Error listing target audiences:', err);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 },
    );
  }
}

/**
 * POST /api/v1/target-audiences
 *
 * Creates a new TargetAudience row scoped to the caller's organization.
 * Required body: { brandId: number, name: string }
 * Optional body: { description: string }
 *
 * Note: userId is automatically extracted from the session (account_id claim)
 * and cannot be provided by the caller.
 */
export async function POST(req: NextRequest) {
  const auth = await authorize(req, { roles: WRITE_ROLES });
  if (!auth.authorized) return auth.response;

  const cookieHeader = req.headers.get('cookie');
  const isSubscriptionActive = await checkSubscriptionStatus(
    auth.config,
    cookieHeader,
  );
  if (!isSubscriptionActive) {
    return NextResponse.json(
      { error: 'Unauthorized: Active subscription required' },
      { status: 401 },
    );
  }

  const ctx = buildServiceContext(auth);
  if (!ctx.actorUserId) {
    return NextResponse.json(
      { error: 'Account ID not found in session' },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const bodyObj = body as Record<string, unknown>;
  const brandId = Number(bodyObj.brandId);
  const name = (bodyObj.name ?? '').toString().trim();
  const description =
    bodyObj.description !== undefined && bodyObj.description !== null
      ? String(bodyObj.description)
      : null;

  if (!Number.isInteger(brandId) || !name) {
    return NextResponse.json(
      { error: 'brandId and name are required' },
      { status: 400 },
    );
  }

  const { prisma } = auth.config;
  const brand = await prisma.brand.findFirst({
    where: { id: brandId, orgId: ctx.orgId },
  });
  if (!brand) {
    return NextResponse.json({ error: 'Brand not found' }, { status: 404 });
  }

  try {
    const targetAudience = await prisma.targetAudience.create({
      data: {
        userId: ctx.actorUserId,
        orgId: ctx.orgId,
        brandId,
        name,
        description,
      },
    });
    return NextResponse.json(targetAudience, { status: 201 });
  } catch (err) {
    console.error('Error creating target audience:', err);
    const errorMessage =
      err instanceof Error ? err.message : 'Internal Server Error';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
