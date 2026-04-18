// app/api/v1/advisor/[id]/route.ts
// GET /api/v1/advisor/:id - Returns advisor prompt metadata for chat. Org-scoped.

import { NextRequest, NextResponse } from 'next/server';
import {
  authorize,
  buildServiceContext,
  READ_ROLES,
} from '@/lib/auth/requireAuth';
import { getAdvisorPromptById } from '@/services/advisor-prompt.service';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorize(req, { roles: READ_ROLES });
  if (!auth.authorized) return auth.response;

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (isNaN(id)) {
    return NextResponse.json({ error: 'Invalid prompt ID' }, { status: 400 });
  }

  const ctx = buildServiceContext(auth);
  const prompt = await getAdvisorPromptById(auth.config.prisma, ctx, id);
  if (!prompt) {
    return NextResponse.json({ error: 'Prompt not found' }, { status: 404 });
  }

  return NextResponse.json({
    id: prompt.id,
    name: prompt.name,
    status: prompt.status,
    output_parent_type: prompt.output_parent_type ?? null,
  });
}
