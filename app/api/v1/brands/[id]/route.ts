// app/api/v1/brands/[id]/route.ts

import { NextRequest, NextResponse } from 'next/server';
import {
  authorize,
  buildServiceContext,
  READ_ROLES,
  WRITE_ROLES,
} from '@/lib/auth/requireAuth';
import { checkSubscriptionStatus } from '@/lib/usage/checkSubscriptionStatus';

// GET /api/v1/brands/[id]  → get single brand. Any authenticated role with an organization.
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorize(req, { roles: READ_ROLES });
  if (!auth.authorized) return auth.response;

  const { config } = auth;
  const { orgId } = buildServiceContext(auth);

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (isNaN(id)) {
    return NextResponse.json({ error: 'Invalid brand ID' }, { status: 400 });
  }

  const brand = await config.prisma.brand.findFirst({
    where: { id, orgId },
  });

  if (!brand) {
    return NextResponse.json({ error: 'Brand not found' }, { status: 404 });
  }

  return NextResponse.json(brand);
}

// PUT /api/v1/brands/[id]  → update brand. platform_admin/admin/owner/member.
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const { orgId } = buildServiceContext(auth);

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (isNaN(id)) {
    return NextResponse.json({ error: 'Invalid brand ID' }, { status: 400 });
  }

  try {
    const body = await req.json();

    const updateData: { name?: string; description?: string | null } = {};
    if (body.name !== undefined) updateData.name = body.name;
    if (body.description !== undefined) {
      updateData.description = body.description || null;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    const result = await config.prisma.brand.updateMany({
      where: { id, orgId },
      data: updateData,
    });

    if (result.count === 0) {
      return NextResponse.json({ error: 'Brand not found' }, { status: 404 });
    }

    const brand = await config.prisma.brand.findFirst({ where: { id, orgId } });
    return NextResponse.json(brand);
  } catch (err: unknown) {
    console.error('Error updating brand:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// DELETE /api/v1/brands/[id]  → delete brand. platform_admin/admin/owner/member.
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const { orgId } = buildServiceContext(auth);

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (isNaN(id)) {
    return NextResponse.json({ error: 'Invalid brand ID' }, { status: 400 });
  }

  try {
    const result = await config.prisma.brand.deleteMany({
      where: { id, orgId },
    });

    if (result.count === 0) {
      return NextResponse.json({ error: 'Brand not found' }, { status: 404 });
    }

    return NextResponse.json(
      { message: 'Brand deleted successfully' },
      { status: 200 },
    );
  } catch (err: unknown) {
    console.error('Error deleting brand:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
