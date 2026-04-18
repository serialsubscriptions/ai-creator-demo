// app/api/v1/categories/[id]/route.ts

import { NextRequest, NextResponse } from 'next/server';
import {
  authorize,
  buildServiceContext,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import {
  getCategoryById,
  updateCategory,
  setCategoryStatus,
} from '@/services/category.service';
import { CategoryStatus } from '@prisma/client';

// GET /api/v1/categories/[id]  → get single category. Platform admin only.
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorize(req, { roles: PLATFORM_ADMIN_ROLES });
  if (!auth.authorized) return auth.response;

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (isNaN(id)) {
    return NextResponse.json({ error: 'Invalid category ID' }, { status: 400 });
  }

  const ctx = buildServiceContext(auth);
  const category = await getCategoryById(auth.config.prisma, ctx, id);
  if (!category) {
    return NextResponse.json({ error: 'Category not found' }, { status: 404 });
  }

  return NextResponse.json(category);
}

// PATCH /api/v1/categories/[id]  → update name and/or status. Platform admin only.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorize(req, { roles: PLATFORM_ADMIN_ROLES });
  if (!auth.authorized) return auth.response;

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (isNaN(id)) {
    return NextResponse.json({ error: 'Invalid category ID' }, { status: 400 });
  }

  let body: { name?: string; status?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const validStatuses: CategoryStatus[] = ['draft', 'active', 'archive'];
  const status =
    typeof body.status === 'string' &&
    validStatuses.includes(body.status as CategoryStatus)
      ? (body.status as CategoryStatus)
      : undefined;

  const ctx = buildServiceContext(auth);

  if (body.name !== undefined) {
    const trimmed = typeof body.name === 'string' ? body.name.trim() : '';
    if (!trimmed) {
      return NextResponse.json({ error: 'name cannot be empty' }, { status: 400 });
    }
  }

  try {
    let result = await getCategoryById(auth.config.prisma, ctx, id);
    if (!result) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    if (body.name !== undefined) {
      const updated = await updateCategory(auth.config.prisma, ctx, id, {
        name: (typeof body.name === 'string' ? body.name.trim() : '') || undefined,
      });
      result = updated ?? result;
    }
    if (status !== undefined) {
      const updated = await setCategoryStatus(auth.config.prisma, ctx, id, status);
      result = updated ?? result;
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error('Error updating category:', err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Failed to update category',
      },
      { status: 500 },
    );
  }
}
