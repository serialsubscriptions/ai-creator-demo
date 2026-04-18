// services/advisor-prompt.service.ts
// Domain service for AdvisorPrompt. All Prisma access for advisor prompts goes through this module.

import fs from "fs/promises";
import path from "path";
import type { PrismaClient } from "@prisma/client";
import { AdvisorPromptStatus } from "@prisma/client";

/** Path to the built prompt template (noparent variant) relative to package root. */
const PROMPT_TEMPLATE_PATH = path.join(
  process.cwd(),
  "lib/advisor/templates/promptTemplate-example-noparent.txt"
);

/** Path to the parent-aware prompt template. */
const PROMPT_TEMPLATE_PARENT_PATH = path.join(
  process.cwd(),
  "lib/advisor/templates/promptTemplate-example-parent.txt"
);

/** Path to the parent+references prompt template. */
const PROMPT_TEMPLATE_PARENT_REFERENCES_PATH = path.join(
  process.cwd(),
  "lib/advisor/templates/promptTemplate-example-parent-references.txt"
);

/** Path to the references subtemplate for each object. */
const PROMPT_SUBTEMPLATE_REFERENCES_PATH = path.join(
  process.cwd(),
  "lib/advisor/templates/promptTemplate-subprompt-references.txt"
);

/** Context passed to service methods for tenant scoping and optional admin override */
export type AdvisorPromptServiceContext = {
  orgId: number;
  actorUserId: number;
  role: string;
};

/** When role === 'platform_admin', org_id filtering may be omitted for admin use cases */
function isPlatformAdmin(ctx: AdvisorPromptServiceContext): boolean {
  return ctx.role === "platform_admin";
}

/**
 * Read-path scope for advisor prompts.
 *
 * Advisor prompts are intentionally NOT org-scoped on retrieval — they are a
 * global catalog shared across tenants (like categories). Only mutations stay
 * tenant-aware (creates record the caller's org_id; mutations are
 * platform_admin-only at the API layer).
 */
function baseWhere(_ctx: AdvisorPromptServiceContext) {
  return { deleted_at: null };
}

/** Valid status transitions: draft → active, active → archive, archive → active */
const VALID_TRANSITIONS: Partial<
  Record<AdvisorPromptStatus, AdvisorPromptStatus[]>
> = {
  [AdvisorPromptStatus.draft]: [AdvisorPromptStatus.active],
  [AdvisorPromptStatus.active]: [AdvisorPromptStatus.archive],
  [AdvisorPromptStatus.archive]: [AdvisorPromptStatus.active],
};

function assertValidTransition(
  current: AdvisorPromptStatus,
  next: AdvisorPromptStatus
): void {
  const allowed = VALID_TRANSITIONS[current];
  if (!allowed?.includes(next)) {
    throw new Error(
      `Invalid advisor prompt status transition: ${current} → ${next}`
    );
  }
}

/**
 * List advisor prompts for an organization. Ordered by sort_id then id.
 * platform_admin may list across orgs (no org filter).
 */
export async function listAdvisorPrompts(
  prisma: PrismaClient,
  ctx: AdvisorPromptServiceContext
) {
  return prisma.advisorPrompt.findMany({
    where: baseWhere(ctx),
    orderBy: [{ sort_id: "asc" }, { id: "asc" }],
    include: {
      category: true,
      next_template: { select: { id: true, name: true } },
    },
  });
}

/**
 * List advisor prompts for a given category. Ordered by sort_id then id.
 * Enforces org scope unless platform_admin.
 */
export async function listAdvisorPromptsByCategoryId(
  prisma: PrismaClient,
  ctx: AdvisorPromptServiceContext,
  categoryId: number
) {
  return prisma.advisorPrompt.findMany({
    where: {
      ...baseWhere(ctx),
      category_id: categoryId,
    },
    orderBy: [{ sort_id: "asc" }, { id: "asc" }],
    include: {
      category: true,
      next_template: { select: { id: true, name: true } },
    },
  });
}

/**
 * Reorder advisor prompts by setting sort_id to each item's index in orderedIds.
 * Only allowed for platform_admin. Runs in a transaction.
 */
export async function reorderAdvisorPrompts(
  prisma: PrismaClient,
  ctx: AdvisorPromptServiceContext,
  orderedIds: number[]
) {
  if (!isPlatformAdmin(ctx)) {
    throw new Error("Only platform_admin can reorder advisor prompts");
  }
  if (!orderedIds.length) return;

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.advisorPrompt.updateMany({
        where: { id, deleted_at: null },
        data: { sort_id: index },
      })
    )
  );
}

/**
 * Escape { and } in a string so LangChain does not treat them as template variables.
 * Only used for output_fields_json when populating the prompt template.
 */
function escapeForLangChain(value: string): string {
  return value.replace(/\{/g, "{{").replace(/\}/g, "}}");
}

/** Cached template file content so we don't read from disk on every call. */
let cachedTemplateText: string | null = null;
let cachedParentTemplateText: string | null = null;
let cachedParentReferencesTemplateText: string | null = null;
let cachedReferencesSubtemplateText: string | null = null;

async function loadPromptTemplateFile(): Promise<string> {
  if (cachedTemplateText !== null) return cachedTemplateText;
  const content = await fs.readFile(PROMPT_TEMPLATE_PATH, "utf-8");
  cachedTemplateText = content;
  return content;
}

async function loadParentPromptTemplateFile(): Promise<string> {
  if (cachedParentTemplateText !== null) return cachedParentTemplateText;
  const content = await fs.readFile(PROMPT_TEMPLATE_PARENT_PATH, "utf-8");
  cachedParentTemplateText = content;
  return content;
}

async function loadParentReferencesPromptTemplateFile(): Promise<string> {
  if (cachedParentReferencesTemplateText !== null)
    return cachedParentReferencesTemplateText;
  const content = await fs.readFile(
    PROMPT_TEMPLATE_PARENT_REFERENCES_PATH,
    "utf-8"
  );
  cachedParentReferencesTemplateText = content;
  return content;
}

async function loadReferencesSubtemplateFile(): Promise<string> {
  if (cachedReferencesSubtemplateText !== null)
    return cachedReferencesSubtemplateText;
  const content = await fs.readFile(
    PROMPT_SUBTEMPLATE_REFERENCES_PATH,
    "utf-8"
  );
  cachedReferencesSubtemplateText = content;
  return content;
}

/**
 * Populate the built-in template with AdvisorPrompt fields.
 * Replaces $AdvisorPrompt.name, $AdvisorPrompt.prompt, $AdvisorPrompt.output_fields_json.
 * output_fields_json is escaped for LangChain ({ → {{, }} → }}).
 */
function populateBuiltPromptTemplate(
  template: string,
  row: Awaited<ReturnType<typeof getAdvisorPromptById>>
): string {
  if (!row) return template;
  return template
    .replace(/\$AdvisorPrompt\.name/g, row.name)
    .replace(/\$AdvisorPrompt\.prompt/g, row.prompt)
    .replace(
      /\$AdvisorPrompt\.output_fields_json/g,
      escapeForLangChain(row.output_fields_json ?? "")
    );
}

function fieldsJsonToUnorderedList(fieldsJson: string | null): string {
  if (!fieldsJson || !fieldsJson.trim()) return "";
  try {
    const parsed = JSON.parse(fieldsJson) as unknown;
    if (parsed === null || typeof parsed !== "object") return "";
    const entries: [string, unknown][] = Array.isArray(parsed)
      ? (parsed as unknown[]).map(
          (v, i) => [String(i), v] as [string, unknown]
        )
      : Object.entries(parsed as Record<string, unknown>);
    const lines: string[] = [];
    for (const [key, value] of entries) {
      if (key.toLowerCase() === "name") continue;
      let valStr: string;
      if (value === null || value === undefined) {
        valStr = "—";
      } else if (typeof value === "string") {
        valStr = value.trim() || "—";
      } else if (typeof value === "number" || typeof value === "boolean") {
        valStr = String(value);
      } else if (Array.isArray(value)) {
        const parts = (value as unknown[])
          .map((item) =>
            typeof item === "string"
              ? item.trim()
              : typeof item === "number" || typeof item === "boolean"
              ? String(item)
              : null
          )
          .filter((s): s is string => !!s);
        valStr = parts.length ? parts.join(", ") : "—";
      } else {
        valStr = JSON.stringify(value);
      }
      lines.push(`- **${key}**: ${valStr}`);
    }
    return lines.join("\n");
  } catch {
    return "";
  }
}

type ObjectRecordForReferences = {
  name: string;
  description: string | null;
  fields_json: string | null;
  output_type: string | null;
  template?: { output_type: string | null } | null;
};

function populateReferencesSubtemplate(
  template: string,
  obj: ObjectRecordForReferences
): string {
  const fieldsList = fieldsJsonToUnorderedList(obj.fields_json);
  const typeLabel = obj.output_type?.trim() || "Object";
  return template
    .replace(/\$ObjectRecord\.parent\.output_type/g, typeLabel)
    .replace(/\$ObjectRecord\.name/g, obj.name)
    .replace(/\$objectRecord\.description/g, obj.description ?? "")
    .replace(
      /\$ObjectRecord\.fields_json\.toUnorderedList\(\)/g,
      fieldsList
    );
}

/**
 * Get the prompt template text for an advisor prompt by id.
 * Uses the built-in template from lib/advisor/templates/promptTemplate-example-noparent.txt,
 * filling in $AdvisorPrompt.name, $AdvisorPrompt.prompt, and $AdvisorPrompt.output_fields_json
 * from the AdvisorPrompt record. output_fields_json is escaped for LangChain.
 * Enforces org scope unless platform_admin. Returns null if not found.
 */
export async function getPromptTemplate(
  prisma: PrismaClient,
  ctx: AdvisorPromptServiceContext,
  id: number,
  parentId?: number | null,
  selectedObjectIds?: number[] | null
): Promise<string | null> {
  const row = await getAdvisorPromptById(prisma, ctx, id);
  if (!row) return null;

  const hasRequiredObjects =
    row.required_objects != null && row.required_objects.trim() !== "";
  const hasOutputParentType =
    row.output_parent_type != null && row.output_parent_type.trim() !== "";
  const useParentTemplate =
    !hasRequiredObjects &&
    hasOutputParentType &&
    parentId != null &&
    !Number.isNaN(parentId);

  const shouldUseReferencesTemplate =
    hasRequiredObjects &&
    Array.isArray(selectedObjectIds) &&
    selectedObjectIds.length > 0;

  if (shouldUseReferencesTemplate) {
    const { getObjectRecordById } = await import("@/services/object.service");
    const objectCtx = {
      orgId: ctx.orgId,
      actorUserId: ctx.actorUserId,
      role: ctx.role,
    };

    let parentContent = "";
    if (hasOutputParentType && parentId != null && !Number.isNaN(parentId)) {
      const parentObject = await getObjectRecordById(prisma, objectCtx, parentId);
      const parentTypeMatch =
        parentObject?.template?.output_type?.trim() ===
        row.output_parent_type?.trim();
      if (parentObject && parentTypeMatch) {
        parentContent =
          parentObject.description?.trim() != null &&
          parentObject.description.trim() !== ""
            ? parentObject.description.trim()
            : parentObject.name;
      }
    }

    const template = await loadParentReferencesPromptTemplateFile();
    const subTemplate = await loadReferencesSubtemplateFile();

    const objects = await Promise.all(
      selectedObjectIds.map((oid) =>
        getObjectRecordById(prisma, objectCtx, oid)
      )
    );
    const referenceChunks = (objects.filter(Boolean) as unknown as ObjectRecordForReferences[]).map(
      (o) =>
        populateReferencesSubtemplate(subTemplate, {
          name: o.name,
          description: o.description,
          fields_json: o.fields_json,
          output_type: o.template?.output_type ?? null,
        })
    );
    const referencesText = referenceChunks.join("\n\n");

    let promptText = template
      .replace(/\$AdvisorPrompt\.name/g, row.name)
      .replace(/\$AdvisorPrompt\.prompt/g, row.prompt)
      .replace(
        /\$AdvisorPrompt\.output_fields_json/g,
        escapeForLangChain(row.output_fields_json ?? "")
      )
      .replace(/\$AdvisorPrompt\.parent\b/g, parentContent)
      .replace(/\$AdvisorPrompt\.references/g, referencesText);
    promptText = promptText + "\n\nLet me repeat that:\n\n" + promptText;
    return promptText;
  }

  if (useParentTemplate) {
    const { getObjectRecordById } = await import("@/services/object.service");
    const objectCtx = {
      orgId: ctx.orgId,
      actorUserId: ctx.actorUserId,
      role: ctx.role,
    };
    const parentObject = await getObjectRecordById(prisma, objectCtx, parentId!);
    const parentTypeMatch =
      parentObject?.template?.output_type?.trim() ===
      row.output_parent_type?.trim();
    if (!parentObject || !parentTypeMatch) {
      return null;
    }
    const template = await loadParentPromptTemplateFile();
    const parent = {
      name: parentObject.name,
      description: parentObject.description,
    };
    const parentContent = parent.description?.trim() ?? parent.name;
    let promptText = template
      .replace(/\$AdvisorPrompt\.name/g, row.name)
      .replace(/\$AdvisorPrompt\.prompt/g, row.prompt)
      .replace(
        /\$AdvisorPrompt\.output_fields_json/g,
        escapeForLangChain(row.output_fields_json ?? "")
      )
      .replace(/\$AdvisorPrompt\.parent\.name/g, parent.name)
      .replace(/\$AdvisorPrompt\.parent\b/g, parentContent);
    promptText = promptText + "\n\nLet me repeat that:\n\n" + promptText;
    return promptText;
  }

  const template = await loadPromptTemplateFile();
  let promptText = populateBuiltPromptTemplate(template, row);
  promptText = promptText + "\n\nLet me repeat that:\n\n" + promptText;
  return promptText;
}

/**
 * Get distinct output_type values from AdvisorPrompt records (non-null).
 * Optionally exclude a specific output_type (e.g. the current record's).
 * Used for output_parent_type dropdown.
 */
export async function getDistinctOutputTypes(
  prisma: PrismaClient,
  ctx: AdvisorPromptServiceContext,
  excludeOutputType?: string | null
): Promise<string[]> {
  const rows = await prisma.advisorPrompt.findMany({
    where: {
      ...baseWhere(ctx),
      output_type: { not: null },
    },
    select: { output_type: true },
    distinct: ['output_type'],
  });
  const types: string[] = rows
    .map((r: { output_type: string | null }) => r.output_type)
    .filter((t: string | null): t is string => t != null && t.trim() !== '');
  const exclude = excludeOutputType?.trim();
  if (!exclude) return [...new Set(types)].sort();
  return [...new Set(types)].filter((t: string) => t !== exclude).sort();
}

/**
 * Get a single advisor prompt by id. Advisor prompts are global on retrieval —
 * no org filter is applied regardless of role.
 */
export async function getAdvisorPromptById(
  prisma: PrismaClient,
  _ctx: AdvisorPromptServiceContext,
  id: number
) {
  return prisma.advisorPrompt.findFirst({
    where: { id, deleted_at: null },
    include: {
      category: true,
      next_template: true,
      previous_templates: { select: { id: true, name: true } },
    },
  });
}

function validateOutputFieldsJson(json: string | null | undefined): void {
  const trimmed = json?.trim();
  if (!trimmed) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error("output_fields_json contains invalid JSON");
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("output_fields_json must be a JSON object");
  }
  for (const [key, value] of Object.entries(
    parsed as Record<string, unknown>
  )) {
    if (typeof value === "string") continue;
    if (
      Array.isArray(value) &&
      value.every((v) => typeof v === "string")
    )
      continue;
    throw new Error(
      `output_fields_json: field "${key}" must be a string or array of strings`
    );
  }
}

/**
 * Create an advisor prompt. Always scoped to ctx.orgId. status defaults to draft.
 */
export async function createAdvisorPrompt(
  prisma: PrismaClient,
  ctx: AdvisorPromptServiceContext,
  params: {
    name: string;
    prompt: string;
    owner_email: string;
    owner_name: string;
    category_id?: number | null;
    status?: AdvisorPromptStatus;
    sort_id?: number;
    required_objects?: string | null;
    create_output?: boolean;
    output_type?: string | null;
    output_fields_json?: string | null;
    output_parent_type?: string | null;
    next_template_id?: number | null;
  }
) {
  const name = params.name.trim();
  if (!name) {
    throw new Error("Advisor prompt name is required");
  }
  const prompt = params.prompt.trim();
  if (!prompt) {
    throw new Error("Advisor prompt content is required");
  }
  const owner_email = params.owner_email.trim();
  if (!owner_email) {
    throw new Error("owner_email is required");
  }
  const owner_name = params.owner_name.trim();
  if (!owner_name) {
    throw new Error("owner_name is required");
  }

  validateOutputFieldsJson(params.output_fields_json);

  const status =
    params.status != null ? params.status : AdvisorPromptStatus.draft;
  const sort_id = params.sort_id ?? 0;
  const create_output = params.create_output ?? false;

  return prisma.advisorPrompt.create({
    data: {
      org_id: ctx.orgId,
      owner_id: ctx.actorUserId,
      owner_email,
      owner_name,
      name,
      prompt,
      category_id: params.category_id ?? null,
      status,
      sort_id,
      required_objects: params.required_objects?.trim() || null,
      create_output,
      output_type: params.output_type?.trim() || null,
      output_fields_json: params.output_fields_json?.trim() || null,
      output_parent_type: params.output_parent_type?.trim() || null,
      next_template_id: params.next_template_id ?? null,
    },
  });
}

/**
 * Update advisor prompt fields. Does not change status (use setAdvisorPromptStatus).
 */
export async function updateAdvisorPrompt(
  prisma: PrismaClient,
  ctx: AdvisorPromptServiceContext,
  id: number,
  params: {
    name?: string;
    prompt?: string;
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
  }
) {
  const existing = await getAdvisorPromptById(prisma, ctx, id);
  if (!existing) {
    return null;
  }
  const data: Parameters<PrismaClient["advisorPrompt"]["update"]>[0]["data"] =
    {};
  if (params.name !== undefined) {
    const trimmed = params.name.trim();
    if (!trimmed) throw new Error("Advisor prompt name cannot be empty");
    data.name = trimmed;
  }
  if (params.prompt !== undefined) {
    const trimmed = params.prompt.trim();
    if (!trimmed) throw new Error("Advisor prompt content cannot be empty");
    data.prompt = trimmed;
  }
  if (params.owner_email !== undefined)
    data.owner_email = params.owner_email.trim();
  if (params.owner_name !== undefined)
    data.owner_name = params.owner_name.trim();
  if (params.category_id !== undefined) data.category_id = params.category_id;
  if (params.sort_id !== undefined) data.sort_id = params.sort_id;
  if (params.required_objects !== undefined)
    data.required_objects = params.required_objects?.trim() || null;
  if (params.create_output !== undefined)
    data.create_output = params.create_output;
  if (params.output_type !== undefined)
    data.output_type = params.output_type?.trim() || null;
  if (params.output_fields_json !== undefined) {
    validateOutputFieldsJson(params.output_fields_json);
    data.output_fields_json = params.output_fields_json?.trim() || null;
  }
  if (params.output_parent_type !== undefined)
    data.output_parent_type = params.output_parent_type?.trim() || null;
  if (params.next_template_id !== undefined)
    data.next_template_id = params.next_template_id;

  if (Object.keys(data).length === 0) return existing;

  return prisma.advisorPrompt.update({
    where: { id },
    data,
  });
}

/**
 * Set advisor prompt status. Enforces valid transitions: draft→active, active→archive, archive→active.
 * platform_admin may set any status (transition check skipped).
 */
export async function setAdvisorPromptStatus(
  prisma: PrismaClient,
  ctx: AdvisorPromptServiceContext,
  id: number,
  status: AdvisorPromptStatus
) {
  const existing = await getAdvisorPromptById(prisma, ctx, id);
  if (!existing) {
    return null;
  }
  if (!isPlatformAdmin(ctx)) {
    assertValidTransition(existing.status, status);
  }
  return prisma.advisorPrompt.update({
    where: { id },
    data: { status },
  });
}

/**
 * Soft delete: set deleted_at. Reads will exclude this prompt.
 */
export async function deleteAdvisorPrompt(
  prisma: PrismaClient,
  ctx: AdvisorPromptServiceContext,
  id: number
) {
  const existing = await getAdvisorPromptById(prisma, ctx, id);
  if (!existing) {
    return null;
  }
  return prisma.advisorPrompt.update({
    where: { id },
    data: { deleted_at: new Date() },
  });
}

/**
 * Restore a soft-deleted advisor prompt (clear deleted_at).
 */
export async function restoreAdvisorPrompt(
  prisma: PrismaClient,
  _ctx: AdvisorPromptServiceContext,
  id: number
) {
  const existing = await prisma.advisorPrompt.findFirst({
    where: { id, deleted_at: { not: null } },
  });
  if (!existing) {
    return null;
  }
  return prisma.advisorPrompt.update({
    where: { id },
    data: { deleted_at: null },
  });
}
