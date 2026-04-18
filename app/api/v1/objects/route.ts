// app/api/v1/objects/route.ts

import { NextRequest, NextResponse } from 'next/server';
import {
  authorize,
  buildServiceContext,
  PLATFORM_ADMIN_ROLES,
  READ_ROLES,
} from '@/lib/auth/requireAuth';
import {
  createObjectRecord,
  listObjectRecordsByOutputType,
} from '@/services/object.service';
import { reportAdGenerationEvent } from '@/lib/usage/reportUsageEvent';

// GET /api/v1/objects?outputType=X → list objects whose template has output_type = X
// Platform_admin sees all; others are org-scoped. Any authenticated role allowed.
export async function GET(req: NextRequest) {
  const auth = await authorize(req, { roles: READ_ROLES });
  if (!auth.authorized) return auth.response;

  const ctx = buildServiceContext(auth);

  const { searchParams } = new URL(req.url);
  const outputType = searchParams.get('outputType');
  if (!outputType || !outputType.trim()) {
    return NextResponse.json(
      { error: 'outputType query param is required' },
      { status: 400 },
    );
  }

  const parentParam = searchParams.get('parentId');
  const parentId =
    parentParam != null && parentParam.trim()
      ? parseInt(parentParam.trim(), 10)
      : null;
  const parentIdValid =
    parentId != null && !Number.isNaN(parentId) && parentId > 0
      ? parentId
      : null;

  const objects = await listObjectRecordsByOutputType(
    auth.config.prisma,
    ctx,
    outputType,
    { parentId: parentIdValid },
  );
  return NextResponse.json(objects);
}

// POST /api/v1/objects → create object record. Platform admin only.
// Body: { name, org_name, owner_email?, owner_name?, template_id?, parent_id?, fields_json?, description? }
// Session claims → owner_id (account_id), org_id (organization_id);
//                  body or session → owner_email, owner_name.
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
    name?: string;
    org_name?: string;
    owner_email?: string;
    owner_name?: string;
    template_id?: unknown;
    parent_id?: unknown;
    fields_json?: string | null;
    description?: string | null;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) {
    return NextResponse.json({ error: 'name is required' }, { status: 400 });
  }

  const org_name = typeof body.org_name === 'string' ? body.org_name.trim() : '';
  if (!org_name) {
    return NextResponse.json({ error: 'org_name is required' }, { status: 400 });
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

  const template_id =
    body.template_id == null
      ? undefined
      : typeof body.template_id === 'number'
        ? body.template_id
        : typeof body.template_id === 'string'
          ? parseInt(body.template_id, 10)
          : undefined;
  const parent_id =
    body.parent_id == null
      ? undefined
      : typeof body.parent_id === 'number'
        ? body.parent_id
        : typeof body.parent_id === 'string'
          ? parseInt(body.parent_id, 10)
          : undefined;

  try {
    const created = await createObjectRecord(auth.config.prisma, ctx, {
      name,
      org_name,
      owner_email,
      owner_name,
      template_id:
        template_id != null && !Number.isNaN(template_id) ? template_id : null,
      parent_id:
        parent_id != null && !Number.isNaN(parent_id) ? parent_id : null,
      fields_json: typeof body.fields_json === 'string' ? body.fields_json : null,
      description: typeof body.description === 'string' ? body.description : null,
    });

    await reportAdGenerationEvent({
      req,
      object: { id: created.id, name: created.name },
      metadata: {
        source: 'api/v1/objects',
        template_id: created.template_id ?? null,
        parent_id: created.parent_id ?? null,
      },
    });

    return NextResponse.json(created);
  } catch (err) {
    console.error('Error creating object:', err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Failed to create object',
      },
      { status: 500 },
    );
  }
}
