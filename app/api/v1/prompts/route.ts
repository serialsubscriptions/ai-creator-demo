// app/api/v1/prompts/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { AdvisorPromptStatus } from '@prisma/client';
import {
  authorize,
  buildServiceContext,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import { createAdvisorPrompt } from '@/services/advisor-prompt.service';
import { getCategoryById } from '@/services/category.service';

// POST /api/v1/prompts → create advisor prompt. Platform admin only.
// Body: { category_id: number, name: string, prompt: string, status?, owner_email?, owner_name? }
// Session claims → AdvisorPrompt fields: account_id → owner_id, organization_id → org_id,
// email → owner_email, first_name + last_name → owner_name (body may override owner_email/owner_name).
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
  const owner_email_from_session = claims.email as string | undefined;
  const firstName = claims.first_name as string | undefined;
  const lastName = claims.last_name as string | undefined;
  const owner_name_from_session = [firstName, lastName]
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    .join(' ')
    .trim();

  let body: {
    category_id?: unknown;
    name?: string;
    prompt?: string;
    status?: string;
    owner_email?: string;
    owner_name?: string;
    create_output?: boolean;
    output_type?: string;
    output_parent_type?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const categoryId =
    typeof body.category_id === 'number'
      ? body.category_id
      : typeof body.category_id === 'string'
        ? parseInt(body.category_id, 10)
        : undefined;
  if (categoryId === undefined || Number.isNaN(categoryId)) {
    return NextResponse.json(
      { error: 'category_id is required and must be a number' },
      { status: 400 },
    );
  }

  const category = await getCategoryById(auth.config.prisma, ctx, categoryId);
  if (!category) {
    return NextResponse.json(
      { error: 'Invalid category_id: category not found' },
      { status: 400 },
    );
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) {
    return NextResponse.json({ error: 'name is required' }, { status: 400 });
  }
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) {
    return NextResponse.json({ error: 'prompt is required' }, { status: 400 });
  }

  const owner_email =
    typeof body.owner_email === 'string' && body.owner_email.trim()
      ? body.owner_email.trim()
      : owner_email_from_session?.trim() || '';
  if (!owner_email) {
    return NextResponse.json(
      { error: 'owner_email is required (or provide a session with email)' },
      { status: 400 },
    );
  }

  const owner_name =
    typeof body.owner_name === 'string' && body.owner_name.trim()
      ? body.owner_name.trim()
      : owner_name_from_session || 'User';
  if (!owner_name.trim()) {
    return NextResponse.json(
      {
        error:
          'owner_name is required (or provide a session with first_name/last_name)',
      },
      { status: 400 },
    );
  }

  const validStatuses: AdvisorPromptStatus[] = [
    AdvisorPromptStatus.draft,
    AdvisorPromptStatus.active,
    AdvisorPromptStatus.archive,
  ];
  const status =
    typeof body.status === 'string' &&
    validStatuses.includes(body.status as AdvisorPromptStatus)
      ? (body.status as AdvisorPromptStatus)
      : undefined;

  try {
    const create_output = body.create_output === true;
    const output_type =
      create_output &&
      typeof body.output_type === 'string' &&
      body.output_type.trim()
        ? body.output_type.trim()
        : null;
    const output_parent_type =
      create_output &&
      typeof body.output_parent_type === 'string' &&
      body.output_parent_type.trim()
        ? body.output_parent_type.trim()
        : null;

    const created = await createAdvisorPrompt(auth.config.prisma, ctx, {
      category_id: categoryId,
      name,
      prompt,
      owner_email,
      owner_name,
      status,
      create_output,
      output_type,
      output_parent_type,
    });
    return NextResponse.json(created);
  } catch (err) {
    console.error('Error creating advisor prompt:', err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to create advisor prompt',
      },
      { status: 500 },
    );
  }
}
