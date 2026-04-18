// services/object.service.ts
// Domain service for ObjectRecord (table: object). All Prisma access for objects goes through this module.

import type { PrismaClient } from "@prisma/client";

/** Context passed to service methods for tenant scoping and optional admin override */
export type ObjectServiceContext = {
  orgId: number;
  actorUserId: number;
  role: string;
};

/** When role === 'platform_admin', org_id filtering may be omitted for admin use cases */
function isPlatformAdmin(ctx: ObjectServiceContext): boolean {
  return ctx.role === "platform_admin";
}

function baseWhere(ctx: ObjectServiceContext) {
  if (isPlatformAdmin(ctx)) {
    return { deleted_at: null };
  }
  return {
    org_id: ctx.orgId,
    deleted_at: null,
  };
}

/**
 * List object records for an organization. Ordered by id.
 * platform_admin may list across orgs (no org filter).
 * When rootsOnly is true, only returns records where parent_id is null.
 */
export async function listObjectRecords(
  prisma: PrismaClient,
  ctx: ObjectServiceContext,
  options?: { rootsOnly?: boolean }
) {
  const where = {
    ...baseWhere(ctx),
    ...(options?.rootsOnly && { parent_id: null }),
  };
  return prisma.objectRecord.findMany({
    where,
    orderBy: { id: "asc" },
    include: {
      // Include full template so output_type is available (AdvisorPrompt.output_type)
      template: true,
      parent: { select: { id: true, name: true } },
    },
  });
}

/**
 * List object records by template. Enforces org scope unless platform_admin.
 */
export async function listObjectRecordsByTemplateId(
  prisma: PrismaClient,
  ctx: ObjectServiceContext,
  templateId: number
) {
  return prisma.objectRecord.findMany({
    where: {
      ...baseWhere(ctx),
      template_id: templateId,
    },
    orderBy: { id: "asc" },
    include: {
      template: { select: { id: true, name: true } },
      parent: { select: { id: true, name: true } },
    },
  });
}

/**
 * List object records whose template has output_type = outputType.
 * platform_admin sees all; others see only org-scoped objects.
 * When parentId is provided, filters to objects with parent_id == parentId.
 */
export async function listObjectRecordsByOutputType(
  prisma: PrismaClient,
  ctx: ObjectServiceContext,
  outputType: string,
  options?: { parentId?: number | null }
) {
  const typeTrimmed = outputType.trim();
  if (!typeTrimmed) return [];
  const parentId =
    options?.parentId != null && options.parentId > 0 ? options.parentId : undefined;
  return prisma.objectRecord.findMany({
    where: {
      ...baseWhere(ctx),
      template: { output_type: typeTrimmed },
      ...(parentId != null && { parent_id: parentId }),
    },
    orderBy: { id: "asc" },
    select: { id: true, name: true },
  });
}

/**
 * List object records by parent (children of a given object). Enforces org scope unless platform_admin.
 */
export async function listObjectRecordsByParentId(
  prisma: PrismaClient,
  ctx: ObjectServiceContext,
  parentId: number
) {
  return prisma.objectRecord.findMany({
    where: {
      ...baseWhere(ctx),
      parent_id: parentId,
    },
    orderBy: { id: "asc" },
    include: {
      template: true,
      parent: { select: { id: true, name: true } },
    },
  });
}

/**
 * Get a single object record by id. Enforces org scope unless platform_admin.
 */
export async function getObjectRecordById(
  prisma: PrismaClient,
  ctx: ObjectServiceContext,
  id: number
) {
  const where = isPlatformAdmin(ctx)
    ? { id, deleted_at: null }
    : { id, org_id: ctx.orgId, deleted_at: null };
  return prisma.objectRecord.findFirst({
    where,
    include: {
      template: true,
      parent: { select: { id: true, name: true } },
      children: {
        select: {
          id: true,
          name: true,
          template: { select: { output_type: true } },
        },
      },
    },
  });
}

/**
 * Create an object record. Always scoped to ctx.orgId.
 * Validates that template_id (AdvisorPrompt, global / not org-scoped) and
 * parent_id (ObjectRecord, tenant-scoped) exist. Parent must be in the caller's
 * org unless platform_admin; the template has no org restriction.
 */
export async function createObjectRecord(
  prisma: PrismaClient,
  ctx: ObjectServiceContext,
  params: {
    name: string;
    owner_email: string;
    owner_name: string;
    org_name: string;
    template_id?: number | null;
    parent_id?: number | null;
    fields_json?: string | null;
    description?: string | null;
  }
) {
  const name = params.name.trim();
  if (!name) {
    throw new Error("Object name is required");
  }
  const owner_email = params.owner_email.trim();
  if (!owner_email) {
    throw new Error("owner_email is required");
  }
  const owner_name = params.owner_name.trim();
  if (!owner_name) {
    throw new Error("owner_name is required");
  }
  const org_name = params.org_name.trim();
  if (!org_name) {
    throw new Error("org_name is required");
  }

  if (params.template_id != null && params.template_id > 0) {
    const template = await prisma.advisorPrompt.findFirst({
      where: { id: params.template_id, deleted_at: null },
      select: { id: true },
    });
    if (!template) {
      throw new Error("Template not found");
    }
    // AdvisorPrompt templates are global (not org-scoped); any authenticated
    // caller whose request already passed auth may reference any active
    // template. Write authorization for the ObjectRecord itself is enforced
    // at the API layer and via ctx.orgId on the record below.
  }

  if (params.parent_id != null && params.parent_id > 0) {
    const parent = await prisma.objectRecord.findFirst({
      where: { id: params.parent_id, deleted_at: null },
    });
    if (!parent) {
      throw new Error("Parent object not found");
    }
    if (!isPlatformAdmin(ctx) && parent.org_id !== ctx.orgId) {
      throw new Error("Parent must belong to the same organization");
    }
  }

  return prisma.objectRecord.create({
    data: {
      org_id: ctx.orgId,
      owner_id: ctx.actorUserId,
      owner_email,
      owner_name,
      org_name,
      name,
      template_id: params.template_id ?? null,
      parent_id: params.parent_id ?? null,
      fields_json: params.fields_json?.trim() || null,
      description: params.description?.trim() || null,
    },
  });
}

/**
 * Update object record fields.
 */
export async function updateObjectRecord(
  prisma: PrismaClient,
  ctx: ObjectServiceContext,
  id: number,
  params: {
    name?: string;
    owner_email?: string;
    owner_name?: string;
    org_name?: string;
    template_id?: number | null;
    parent_id?: number | null;
    fields_json?: string | null;
    description?: string | null;
  }
) {
  const existing = await getObjectRecordById(prisma, ctx, id);
  if (!existing) {
    return null;
  }

  if (params.template_id !== undefined && params.template_id != null && params.template_id > 0) {
    const template = await prisma.advisorPrompt.findFirst({
      where: { id: params.template_id, deleted_at: null },
      select: { id: true },
    });
    if (!template) {
      throw new Error("Template not found");
    }
    // AdvisorPrompt templates are global (not org-scoped); see createObjectRecord.
  }

  if (params.parent_id !== undefined && params.parent_id != null && params.parent_id > 0) {
    const parent = await prisma.objectRecord.findFirst({
      where: { id: params.parent_id, deleted_at: null },
    });
    if (!parent) {
      throw new Error("Parent object not found");
    }
    if (!isPlatformAdmin(ctx) && parent.org_id !== ctx.orgId) {
      throw new Error("Parent must belong to the same organization");
    }
    if (params.parent_id === id) {
      throw new Error("Object cannot be its own parent");
    }
  }

  const data: Parameters<PrismaClient["objectRecord"]["update"]>[0]["data"] = {};
  if (params.name !== undefined) {
    const trimmed = params.name.trim();
    if (!trimmed) throw new Error("Object name cannot be empty");
    data.name = trimmed;
  }
  if (params.owner_email !== undefined) data.owner_email = params.owner_email.trim();
  if (params.owner_name !== undefined) data.owner_name = params.owner_name.trim();
  if (params.org_name !== undefined) data.org_name = params.org_name.trim();
  if (params.template_id !== undefined) data.template_id = params.template_id;
  if (params.parent_id !== undefined) data.parent_id = params.parent_id;
  if (params.fields_json !== undefined) data.fields_json = params.fields_json?.trim() || null;
  if (params.description !== undefined) data.description = params.description?.trim() || null;

  if (Object.keys(data).length === 0) return existing;

  return prisma.objectRecord.update({
    where: { id },
    data,
  });
}

/**
 * Soft delete: set deleted_at. Reads will exclude this record.
 */
export async function deleteObjectRecord(
  prisma: PrismaClient,
  ctx: ObjectServiceContext,
  id: number
) {
  const existing = await getObjectRecordById(prisma, ctx, id);
  if (!existing) {
    return null;
  }
  return prisma.objectRecord.update({
    where: { id },
    data: { deleted_at: new Date() },
  });
}

/**
 * Restore a soft-deleted object record (clear deleted_at).
 */
export async function restoreObjectRecord(
  prisma: PrismaClient,
  ctx: ObjectServiceContext,
  id: number
) {
  const where = isPlatformAdmin(ctx)
    ? { id }
    : { id, org_id: ctx.orgId };
  const existing = await prisma.objectRecord.findFirst({
    where: { ...where, deleted_at: { not: null } },
  });
  if (!existing) {
    return null;
  }
  return prisma.objectRecord.update({
    where: { id },
    data: { deleted_at: null },
  });
}
