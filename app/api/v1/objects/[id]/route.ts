// app/api/v1/objects/[id]/route.ts
// GET (view), PATCH (edit), DELETE.
// Reads: any authenticated role with an organization. Writes: platform_admin/admin/owner/member.
// platform_admin sees across orgs (service layer skips org filter when role === 'platform_admin').

import { NextRequest, NextResponse } from 'next/server';
import {
  authorize,
  buildServiceContext,
  READ_ROLES,
  WRITE_ROLES,
} from '@/lib/auth/requireAuth';
import {
  getObjectRecordById,
  updateObjectRecord,
  deleteObjectRecord,
} from '@/services/object.service';

// GET /api/v1/objects/[id] — view single object
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorize(req, { roles: READ_ROLES });
  if (!auth.authorized) return auth.response;

  const ctx = buildServiceContext(auth);

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (Number.isNaN(id)) {
    return NextResponse.json({ error: 'Invalid object ID' }, { status: 400 });
  }

  const record = await getObjectRecordById(auth.config.prisma, ctx, id);
  if (!record) {
    return NextResponse.json({ error: 'Object not found' }, { status: 404 });
  }

  return NextResponse.json(record);
}

// PATCH /api/v1/objects/[id] — update object
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorize(req, { roles: WRITE_ROLES });
  if (!auth.authorized) return auth.response;

  const ctx = buildServiceContext(auth);

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (Number.isNaN(id)) {
    return NextResponse.json({ error: 'Invalid object ID' }, { status: 400 });
  }

  let body: {
    name?: string;
    owner_email?: string;
    owner_name?: string;
    org_name?: string;
    template_id?: number | null;
    parent_id?: number | null;
    fields_json?: string | null;
    description?: string | null;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const updateParams: Parameters<typeof updateObjectRecord>[3] = {};
  if (body.name !== undefined) updateParams.name = body.name;
  if (body.owner_email !== undefined) updateParams.owner_email = body.owner_email;
  if (body.owner_name !== undefined) updateParams.owner_name = body.owner_name;
  if (body.org_name !== undefined) updateParams.org_name = body.org_name;
  if (body.template_id !== undefined) updateParams.template_id = body.template_id;
  if (body.parent_id !== undefined) updateParams.parent_id = body.parent_id;
  if (body.fields_json !== undefined) updateParams.fields_json = body.fields_json;
  if (body.description !== undefined) updateParams.description = body.description;

  if (Object.keys(updateParams).length === 0) {
    return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
  }

  try {
    const updated = await updateObjectRecord(
      auth.config.prisma,
      ctx,
      id,
      updateParams,
    );
    if (!updated) {
      return NextResponse.json({ error: 'Object not found' }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err) {
    console.error('Error updating object:', err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Failed to update object',
      },
      { status: 500 },
    );
  }
}

// DELETE /api/v1/objects/[id] — soft-delete object
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorize(req, { roles: WRITE_ROLES });
  if (!auth.authorized) return auth.response;

  const ctx = buildServiceContext(auth);

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (Number.isNaN(id)) {
    return NextResponse.json({ error: 'Invalid object ID' }, { status: 400 });
  }

  try {
    const result = await deleteObjectRecord(auth.config.prisma, ctx, id);
    if (!result) {
      return NextResponse.json({ error: 'Object not found' }, { status: 404 });
    }
    return NextResponse.json({ message: 'Object deleted' });
  } catch (err) {
    console.error('Error deleting object:', err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Failed to delete object',
      },
      { status: 500 },
    );
  }
}
