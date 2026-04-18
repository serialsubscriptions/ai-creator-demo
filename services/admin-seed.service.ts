// services/admin-seed.service.ts
//
// Overwriting catalog-seed service used by the admin "Initialize" page.
//
// Strategy:
//   * Never writes Prisma directly — re-uses createCategory/updateCategory and
//     createAdvisorPrompt/updateAdvisorPrompt so validation (name trim,
//     output_fields_json shape, status enum) stays in one place.
//   * Categories and advisor prompts are read globally in this codebase, so the
//     findFirst-by-name lookup matches any previously-seeded row regardless of org.
//   * Not idempotent: existing rows (matched by name) are UPDATED so the catalog
//     always reflects the latest seed definition. Any admin edits to seeded
//     rows will be overwritten on each run.

import type { PrismaClient } from '@prisma/client';
import { AdvisorPromptStatus, CategoryStatus } from '@prisma/client';
import {
  createCategory,
  setCategoryStatus,
  updateCategory,
  type CategoryServiceContext,
} from '@/services/category.service';
import {
  createAdvisorPrompt,
  setAdvisorPromptStatus,
  updateAdvisorPrompt,
  type AdvisorPromptServiceContext,
} from '@/services/advisor-prompt.service';
import { ALL_SEED_CATEGORIES, type SeedCategory } from '@/lib/admin/seedData';

export type SeedOwner = {
  email: string;
  name: string;
};

export type SeedItemAction = 'created' | 'updated';

export type SeedCategoryResult = {
  name: string;
  action: SeedItemAction;
  id: number;
};

export type SeedPromptResult = {
  category: string;
  name: string;
  action: SeedItemAction;
  id: number;
  output_type: string;
  output_parent_type: string | null;
};

export type SeedResult = {
  categories: {
    created: number;
    updated: number;
    details: SeedCategoryResult[];
  };
  prompts: {
    created: number;
    updated: number;
    details: SeedPromptResult[];
  };
};

export type AdminSeedServiceContext = CategoryServiceContext &
  AdvisorPromptServiceContext;

async function upsertCategory(
  prisma: PrismaClient,
  ctx: CategoryServiceContext,
  owner: SeedOwner,
  seed: SeedCategory,
): Promise<SeedCategoryResult> {
  // Match by name (case-sensitive), not soft-deleted. Categories are a global
  // catalog, so no org filter is applied.
  const existing = await prisma.category.findFirst({
    where: { name: seed.name, deleted_at: null },
  });

  if (existing) {
    await updateCategory(prisma, ctx, existing.id, {
      sort_id: seed.sort_id,
      owner_email: owner.email,
    });
    if (existing.status !== CategoryStatus.active) {
      await setCategoryStatus(prisma, ctx, existing.id, CategoryStatus.active);
    }
    return { name: seed.name, action: 'updated', id: existing.id };
  }

  const created = await createCategory(prisma, ctx, {
    name: seed.name,
    status: CategoryStatus.active,
    owner_email: owner.email,
  });

  if (seed.sort_id !== 0) {
    await prisma.category.update({
      where: { id: created.id },
      data: { sort_id: seed.sort_id },
    });
  }

  return { name: seed.name, action: 'created', id: created.id };
}

async function upsertPrompts(
  prisma: PrismaClient,
  ctx: AdvisorPromptServiceContext,
  owner: SeedOwner,
  categoryId: number,
  categoryName: string,
  seed: SeedCategory,
): Promise<SeedPromptResult[]> {
  const results: SeedPromptResult[] = [];

  for (const promptSeed of seed.prompts) {
    const existing = await prisma.advisorPrompt.findFirst({
      where: {
        category_id: categoryId,
        name: promptSeed.name,
        deleted_at: null,
      },
    });

    if (existing) {
      const updated = await updateAdvisorPrompt(prisma, ctx, existing.id, {
        prompt: promptSeed.prompt,
        owner_email: owner.email,
        owner_name: owner.name,
        category_id: categoryId,
        sort_id: promptSeed.sort_id,
        create_output: true,
        output_type: promptSeed.output_type,
        output_fields_json: promptSeed.output_fields_json,
        output_parent_type: promptSeed.output_parent_type,
      });
      if (existing.status !== AdvisorPromptStatus.active) {
        await setAdvisorPromptStatus(
          prisma,
          ctx,
          existing.id,
          AdvisorPromptStatus.active,
        );
      }
      results.push({
        category: categoryName,
        name: promptSeed.name,
        action: 'updated',
        id: existing.id,
        output_type: updated?.output_type ?? promptSeed.output_type,
        output_parent_type:
          updated?.output_parent_type ?? promptSeed.output_parent_type,
      });
      continue;
    }

    const created = await createAdvisorPrompt(prisma, ctx, {
      name: promptSeed.name,
      prompt: promptSeed.prompt,
      owner_email: owner.email,
      owner_name: owner.name,
      category_id: categoryId,
      status: AdvisorPromptStatus.active,
      sort_id: promptSeed.sort_id,
      create_output: true,
      output_type: promptSeed.output_type,
      output_fields_json: promptSeed.output_fields_json,
      output_parent_type: promptSeed.output_parent_type,
    });

    results.push({
      category: categoryName,
      name: promptSeed.name,
      action: 'created',
      id: created.id,
      output_type: created.output_type ?? '',
      output_parent_type: created.output_parent_type,
    });
  }

  return results;
}

/**
 * Seed (and overwrite) the initial category/prompt catalog. Running this will
 * overwrite any existing rows whose name matches the seed definition, forcing
 * the catalog back to the canonical shape. Use with care — admin edits to
 * seeded prompts are replaced.
 *
 * Caller must supply the actor's email and display name — these become
 * owner_email / owner_name on both newly-created and updated records.
 */
export async function seedInitialContent(
  prisma: PrismaClient,
  ctx: AdminSeedServiceContext,
  owner: SeedOwner,
): Promise<SeedResult> {
  if (!owner.email.trim()) {
    throw new Error('seedInitialContent requires a non-empty owner.email');
  }
  if (!owner.name.trim()) {
    throw new Error('seedInitialContent requires a non-empty owner.name');
  }

  const categoryDetails: SeedCategoryResult[] = [];
  const promptDetails: SeedPromptResult[] = [];

  for (const seedCategory of ALL_SEED_CATEGORIES) {
    const catResult = await upsertCategory(prisma, ctx, owner, seedCategory);
    categoryDetails.push(catResult);

    const prompts = await upsertPrompts(
      prisma,
      ctx,
      owner,
      catResult.id,
      seedCategory.name,
      seedCategory,
    );
    promptDetails.push(...prompts);
  }

  const categoriesCreated = categoryDetails.filter(
    (c) => c.action === 'created',
  ).length;
  const promptsCreated = promptDetails.filter((p) => p.action === 'created')
    .length;

  return {
    categories: {
      created: categoriesCreated,
      updated: categoryDetails.length - categoriesCreated,
      details: categoryDetails,
    },
    prompts: {
      created: promptsCreated,
      updated: promptDetails.length - promptsCreated,
      details: promptDetails,
    },
  };
}
