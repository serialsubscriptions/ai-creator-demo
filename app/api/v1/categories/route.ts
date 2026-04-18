// app/api/v1/categories/route.ts

import { NextRequest, NextResponse } from 'next/server';
import {
  authorize,
  buildServiceContext,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import { createCategory } from '@/services/category.service';
import { CategoryStatus } from '@prisma/client';

// POST /api/v1/categories  → create category. Platform admin only.
// Body: { name: string, status?: 'draft' | 'active' | 'archive' }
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

  const email = auth.claims.email as string | undefined;

  const validStatuses = [
    CategoryStatus.draft,
    CategoryStatus.active,
    CategoryStatus.archive,
  ];

  let body: { name?: string; status?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) {
    return NextResponse.json({ error: 'name is required' }, { status: 400 });
  }
  const status =
    typeof body.status === 'string' &&
    validStatuses.includes(body.status as CategoryStatus)
      ? (body.status as CategoryStatus)
      : undefined;

  try {
    const category = await createCategory(auth.config.prisma, ctx, {
      name,
      status,
      owner_email:
        typeof email === 'string' && email.trim() ? email.trim() : undefined,
    });
    return NextResponse.json(category);
  } catch (err) {
    console.error('Error creating category:', err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Failed to create category',
      },
      { status: 500 },
    );
  }
}
