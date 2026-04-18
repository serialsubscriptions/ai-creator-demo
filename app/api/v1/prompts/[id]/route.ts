// app/api/v1/prompts/[id]/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { AdvisorPromptStatus } from '@prisma/client';
import {
  authorize,
  buildServiceContext,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import {
  getAdvisorPromptById,
  updateAdvisorPrompt,
  setAdvisorPromptStatus,
} from '@/services/advisor-prompt.service';

type AdvisorPromptResult =
  | Awaited<ReturnType<typeof getAdvisorPromptById>>
  | Awaited<ReturnType<typeof updateAdvisorPrompt>>
  | Awaited<ReturnType<typeof setAdvisorPromptStatus>>;

// GET /api/v1/prompts/[id] → get single advisor prompt. Platform admin only.
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorize(req, { roles: PLATFORM_ADMIN_ROLES });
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

  return NextResponse.json(prompt);
}

// PATCH /api/v1/prompts/[id] → update advisor prompt. Platform admin only.
// Body: { name?, prompt?, status?, owner_email?, owner_name?, category_id?, sort_id?, ... }
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorize(req, { roles: PLATFORM_ADMIN_ROLES });
  if (!auth.authorized) return auth.response;

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (isNaN(id)) {
    return NextResponse.json({ error: 'Invalid prompt ID' }, { status: 400 });
  }

  let body: {
    name?: string;
    prompt?: string;
    status?: string;
    owner_email?: string;
    owner_name?: string;
    category_id?: number | null;
    sort_id?: number;
    required_objects?: string | null;
    create_output?: boolean;
    output_type?: string | null;
    output_fields_json?: string | null;
    output_parent_type?: string | null;
    next_template_id?: number | null;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const ctx = buildServiceContext(auth);

  if (body.name !== undefined) {
    const trimmed = typeof body.name === 'string' ? body.name.trim() : '';
    if (!trimmed) {
      return NextResponse.json(
        { error: 'name cannot be empty' },
        { status: 400 },
      );
    }
  }
  if (body.prompt !== undefined) {
    const trimmed = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!trimmed) {
      return NextResponse.json(
        { error: 'prompt cannot be empty' },
        { status: 400 },
      );
    }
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
    let result: AdvisorPromptResult | null = await getAdvisorPromptById(
      auth.config.prisma,
      ctx,
      id,
    );
    if (!result) {
      return NextResponse.json({ error: 'Prompt not found' }, { status: 404 });
    }

    const updateParams: Parameters<typeof updateAdvisorPrompt>[3] = {};
    if (body.name !== undefined) updateParams.name = body.name.trim();
    if (body.prompt !== undefined) updateParams.prompt = body.prompt.trim();
    if (body.owner_email !== undefined)
      updateParams.owner_email = body.owner_email.trim();
    if (body.owner_name !== undefined)
      updateParams.owner_name = body.owner_name.trim();
    if (body.category_id !== undefined) updateParams.category_id = body.category_id;
    if (body.sort_id !== undefined) updateParams.sort_id = body.sort_id;
    if (body.required_objects !== undefined)
      updateParams.required_objects = body.required_objects?.trim() || null;
    if (body.create_output !== undefined)
      updateParams.create_output = body.create_output;
    if (body.output_type !== undefined)
      updateParams.output_type = body.output_type?.trim() || null;
    if (body.output_fields_json !== undefined) {
      const trimmedFields = body.output_fields_json?.trim() || null;
      if (trimmedFields) {
        try {
          const parsed = JSON.parse(trimmedFields);
          if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return NextResponse.json(
              { error: 'output_fields_json must be a JSON object' },
              { status: 400 },
            );
          }
          for (const [key, value] of Object.entries(
            parsed as Record<string, unknown>,
          )) {
            if (typeof value === 'string') continue;
            if (Array.isArray(value) && value.every((v) => typeof v === 'string'))
              continue;
            return NextResponse.json(
              {
                error: `output_fields_json: field "${key}" must be a string or array of strings`,
              },
              { status: 400 },
            );
          }
        } catch {
          return NextResponse.json(
            { error: 'output_fields_json contains invalid JSON' },
            { status: 400 },
          );
        }
      }
      updateParams.output_fields_json = trimmedFields;
    }
    if (body.output_parent_type !== undefined)
      updateParams.output_parent_type = body.output_parent_type?.trim() || null;
    if (body.next_template_id !== undefined)
      updateParams.next_template_id = body.next_template_id;

    if (Object.keys(updateParams).length > 0) {
      const updated = await updateAdvisorPrompt(
        auth.config.prisma,
        ctx,
        id,
        updateParams,
      );
      result = updated ?? result;
    }

    if (status !== undefined) {
      const updated = await setAdvisorPromptStatus(
        auth.config.prisma,
        ctx,
        id,
        status,
      );
      result = updated ?? result;
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error('Error updating advisor prompt:', err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Failed to update advisor prompt',
      },
      { status: 500 },
    );
  }
}
