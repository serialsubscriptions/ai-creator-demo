// services/category.service.ts
// Domain service for Category. All Prisma access for categories goes through this module.

import type { PrismaClient } from "@prisma/client";
import { CategoryStatus } from "@prisma/client";

/** Context passed to service methods for tenant scoping and optional admin override */
export type CategoryServiceContext = {
  orgId: number;
  actorUserId: number;
  role: string;
};

/** When role === 'platform_admin', org_id filtering may be omitted for admin use cases */
function isPlatformAdmin(ctx: CategoryServiceContext): boolean {
  return ctx.role === "platform_admin";
}

/**
 * Read-path scope for categories.
 *
 * Categories are intentionally NOT org-scoped on retrieval — they behave as a
 * global catalog shared across tenants. Only mutations stay tenant-aware
 * (creates record the caller's org_id; mutations are platform_admin-only at
 * the API layer).
 */
function baseWhere(_ctx: CategoryServiceContext) {
  return { deleted_at: null };
}

/** Valid status transitions: draft → active, active → archive, archive → active */
const VALID_TRANSITIONS: Partial<Record<CategoryStatus, CategoryStatus[]>> = {
  [CategoryStatus.draft]: [CategoryStatus.active],
  [CategoryStatus.active]: [CategoryStatus.archive],
  [CategoryStatus.archive]: [CategoryStatus.active],
};

function assertValidTransition(
  current: CategoryStatus,
  next: CategoryStatus
): void {
  const allowed = VALID_TRANSITIONS[current];
  if (!allowed?.includes(next)) {
    throw new Error(
      `Invalid category status transition: ${current} → ${next}`
    );
  }
}

/**
 * List categories for an organization. Ordered by sort_id then id.
 * platform_admin may list across orgs (no org filter).
 */
export async function listCategories(
  prisma: PrismaClient,
  ctx: CategoryServiceContext
) {
  return prisma.category.findMany({
    where: baseWhere(ctx),
    orderBy: [
      { sort_id: "asc" },
      { id: "asc" },
    ],
  });
}

/**
 * Reorder categories by setting sort_id to each item's index in orderedIds.
 * Only allowed for platform_admin. Runs in a transaction.
 */
export async function reorderCategories(
  prisma: PrismaClient,
  ctx: CategoryServiceContext,
  orderedIds: number[]
) {
  if (!isPlatformAdmin(ctx)) {
    throw new Error("Only platform_admin can reorder categories");
  }
  if (!orderedIds.length) return;

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.category.updateMany({
        where: { id, deleted_at: null },
        data: { sort_id: index },
      })
    )
  );
}

/**
 * Get a single category by id. Categories are global on retrieval — no org
 * filter is applied regardless of role.
 */
export async function getCategoryById(
  prisma: PrismaClient,
  _ctx: CategoryServiceContext,
  id: number
) {
  return prisma.category.findFirst({
    where: { id, deleted_at: null },
  });
}

/**
 * Create a category. Always scoped to ctx.orgId. status defaults to draft.
 */
export async function createCategory(
  prisma: PrismaClient,
  ctx: CategoryServiceContext,
  params: {
    name: string;
    status?: CategoryStatus;
    org_name?: string | null;
    owner_email?: string | null;
  }
) {
  const name = params.name.trim();
  if (!name) {
    throw new Error("Category name is required");
  }
  const status = params.status != null ? params.status : CategoryStatus.draft;
  const data: {
    org_id: number;
    owner_id: number;
    name: string;
    status: CategoryStatus;
    sort_id: number;
    org_name?: string | null;
    owner_email?: string | null;
  } = {
    org_id: ctx.orgId,
    owner_id: ctx.actorUserId,
    name,
    status,
    sort_id: 0,
  };
  if (params.org_name !== undefined) data.org_name = params.org_name?.trim() || null;
  if (params.owner_email !== undefined) data.owner_email = params.owner_email?.trim() || null;
  return prisma.category.create({
    data,
  });
}

/**
 * Update category name, sort_id, org_name, and/or owner_email. Does not change status (use setCategoryStatus).
 */
export async function updateCategory(
  prisma: PrismaClient,
  ctx: CategoryServiceContext,
  id: number,
  params: {
    name?: string;
    sort_id?: number;
    org_name?: string | null;
    owner_email?: string | null;
  }
) {
  const existing = await getCategoryById(prisma, ctx, id);
  if (!existing) {
    return null;
  }
  const data: {
    name?: string;
    sort_id?: number;
    org_name?: string | null;
    owner_email?: string | null;
  } = {};
  if (params.name !== undefined) {
    const trimmed = params.name.trim();
    if (!trimmed) throw new Error("Category name cannot be empty");
    data.name = trimmed;
  }
  if (params.sort_id !== undefined) data.sort_id = params.sort_id;
  if (params.org_name !== undefined) data.org_name = params.org_name?.trim() || null;
  if (params.owner_email !== undefined) data.owner_email = params.owner_email?.trim() || null;
  if (Object.keys(data).length === 0) return existing;

  return prisma.category.update({
    where: { id },
    data,
  });
}

/**
 * Set category status. Enforces valid transitions: draft→active, active→archive, archive→active.
 * platform_admin may set any status (transition check skipped).
 */
export async function setCategoryStatus(
  prisma: PrismaClient,
  ctx: CategoryServiceContext,
  id: number,
  status: CategoryStatus
) {
  const existing = await getCategoryById(prisma, ctx, id);
  if (!existing) {
    return null;
  }
  if (!isPlatformAdmin(ctx)) {
    assertValidTransition(existing.status, status);
  }
  return prisma.category.update({
    where: { id },
    data: { status },
  });
}

/**
 * Soft delete: set deleted_at. Reads will exclude this category.
 */
export async function deleteCategory(
  prisma: PrismaClient,
  ctx: CategoryServiceContext,
  id: number
) {
  const existing = await getCategoryById(prisma, ctx, id);
  if (!existing) {
    return null;
  }
  return prisma.category.update({
    where: { id },
    data: { deleted_at: new Date() },
  });
}

/**
 * Restore a soft-deleted category (clear deleted_at).
 */
export async function restoreCategory(
  prisma: PrismaClient,
  _ctx: CategoryServiceContext,
  id: number
) {
  const existing = await prisma.category.findFirst({
    where: { id, deleted_at: { not: null } },
  });
  if (!existing) {
    return null;
  }
  return prisma.category.update({
    where: { id },
    data: { deleted_at: null },
  });
}
