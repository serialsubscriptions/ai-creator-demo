// app/api/v1/target-audiences/[id]/route.ts

import { NextRequest, NextResponse } from 'next/server';
import {
  authorize,
  buildServiceContext,
  READ_ROLES,
  WRITE_ROLES,
} from '@/lib/auth/requireAuth';
import { checkSubscriptionStatus } from '@/lib/usage/checkSubscriptionStatus';

async function parseIdParam(params: Promise<{ id: string }>) {
  const { id: idString } = await params;
  const id = Number(idString);
  if (!Number.isInteger(id)) {
    throw new Error('Invalid targetAudience ID');
  }
  return id;
}

// GET /api/v1/target-audiences/[id]  → fetch a single TargetAudience, scoped to orgId
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorize(req, { roles: READ_ROLES });
  if (!auth.authorized) return auth.response;

  const { orgId } = buildServiceContext(auth);

  let id: number;
  try {
    id = await parseIdParam(params);
  } catch {
    return NextResponse.json(
      { error: 'Invalid targetAudience ID' },
      { status: 400 },
    );
  }

  const targetAudience = await auth.config.prisma.targetAudience.findFirst({
    where: { id, orgId },
  });

  if (!targetAudience) {
    return NextResponse.json(
      { error: 'TargetAudience not found' },
      { status: 404 },
    );
  }

  return NextResponse.json(targetAudience);
}

// PUT /api/v1/target-audiences/[id]  → update fields, scoped to orgId
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const { orgId } = buildServiceContext(auth);

  let id: number;
  try {
    id = await parseIdParam(params);
  } catch {
    return NextResponse.json(
      { error: 'Invalid targetAudience ID' },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const updateData: {
    name?: string;
    description?: string | null;
    brandId?: number;
  } = {};

  if (body && typeof body === 'object' && 'name' in body && body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name) {
      return NextResponse.json(
        { error: 'name cannot be empty' },
        { status: 400 },
      );
    }
    updateData.name = name;
  }

  if (
    body &&
    typeof body === 'object' &&
    'description' in body &&
    body.description !== undefined
  ) {
    updateData.description = body.description === null ? null : String(body.description);
  }

  if (
    body &&
    typeof body === 'object' &&
    'brandId' in body &&
    body.brandId !== undefined
  ) {
    const newBrandId = Number(body.brandId);
    if (!Number.isInteger(newBrandId)) {
      return NextResponse.json({ error: 'Invalid brandId' }, { status: 400 });
    }
    const brand = await auth.config.prisma.brand.findFirst({
      where: { id: newBrandId, orgId },
    });
    if (!brand) {
      return NextResponse.json({ error: 'Brand not found' }, { status: 404 });
    }
    updateData.brandId = newBrandId;
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
  }

  try {
    const result = await auth.config.prisma.targetAudience.updateMany({
      where: { id, orgId },
      data: updateData,
    });
    if (result.count === 0) {
      return NextResponse.json(
        { error: 'TargetAudience not found' },
        { status: 404 },
      );
    }
    const updated = await auth.config.prisma.targetAudience.findFirst({
      where: { id, orgId },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error('Error updating target audience:', err);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 },
    );
  }
}

// DELETE /api/v1/target-audiences/[id]
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const { orgId } = buildServiceContext(auth);

  let id: number;
  try {
    id = await parseIdParam(params);
  } catch {
    return NextResponse.json(
      { error: 'Invalid targetAudience ID' },
      { status: 400 },
    );
  }

  try {
    const result = await auth.config.prisma.targetAudience.deleteMany({
      where: { id, orgId },
    });
    if (result.count === 0) {
      return NextResponse.json(
        { error: 'TargetAudience not found' },
        { status: 404 },
      );
    }
    return NextResponse.json(
      { message: 'TargetAudience deleted successfully' },
      { status: 200 },
    );
  } catch (err) {
    console.error('Error deleting target audience:', err);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 },
    );
  }
}
