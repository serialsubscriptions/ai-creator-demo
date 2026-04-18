// app/api/v1/categories/sort/route.ts

import { NextRequest, NextResponse } from 'next/server';
import {
  authorize,
  buildServiceContext,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import { reorderCategories } from '@/services/category.service';

// PUT /api/v1/categories/sort  → set category order. Body: { order: number[] }.
// Platform admin only.
export async function PUT(req: NextRequest) {
  const auth = await authorize(req, { roles: PLATFORM_ADMIN_ROLES });
  if (!auth.authorized) return auth.response;

  let body: { order?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const order = body.order;
  if (!Array.isArray(order)) {
    return NextResponse.json(
      { error: 'order must be an array of category ids' },
      { status: 400 },
    );
  }
  const orderedIds = order.filter(
    (v): v is number => typeof v === 'number' && Number.isInteger(v),
  );
  if (orderedIds.length !== order.length) {
    return NextResponse.json(
      { error: 'order must contain only integers' },
      { status: 400 },
    );
  }

  const ctx = buildServiceContext(auth);

  try {
    await reorderCategories(auth.config.prisma, ctx, orderedIds);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Error reordering categories:', err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Failed to reorder categories',
      },
      { status: 500 },
    );
  }
}
