// lib/advisor/objectPersistence.ts
// Create ObjectRecord when advisor chat completes.

import type { UIMessage } from "ai";
import type { PrismaClient } from "@prisma/client";
import type { SessionManager } from "@serialsubscriptions/platform-integration";
import { createObjectRecord } from "@/services/object.service";
import { chatDebug } from "@/lib/chat/debug";
import { extractObjectDataFromMessages } from "./outputExtraction";

export type CreateObjectFromAdvisorParams = {
  prisma: PrismaClient;
  session: InstanceType<typeof SessionManager>;
  promptId: number;
  conversationalMessages: UIMessage[];
  orgId: number;
  actorUserId: number;
  role: "platform_admin" | "user";
  parentId?: number | null;
};

/**
 * Create an ObjectRecord when advisor chat completes.
 * Extracts data from conversation messages (prior assistant responses) and session claims.
 * Mirrors marketer pattern: JSON and summary are in prior turns, not the current response.
 */
export async function createObjectRecordFromAdvisorChat(
  params: CreateObjectFromAdvisorParams
): Promise<{ id: number; name: string } | null> {
  const { prisma, session, promptId, conversationalMessages, orgId, actorUserId, role, parentId } =
    params;

  chatDebug("[advisor/object] createObjectRecordFromAdvisorChat promptId=%d conversationalMessages=%d", promptId, conversationalMessages.length);

  const extracted = extractObjectDataFromMessages(conversationalMessages);
  if (!extracted) {
    chatDebug("[advisor/object] extraction returned null (no valid JSON with 'name' in messages)");
    return null;
  }

  chatDebug("[advisor/object] extracted name=%s fieldsJsonLen=%d hasDescription=%s", extracted.name, extracted.fieldsJson.length, extracted.description != null);

  const ownerEmail = (await session.getClaim("email")) as string | undefined;
  const firstName = (await session.getClaim("first_name")) as string | undefined;
  const lastName = (await session.getClaim("last_name")) as string | undefined;
  const orgName = (await session.getClaim("organization_name")) as string | undefined;

  const ownerName = [firstName, lastName]
    .filter((s) => typeof s === "string" && String(s).trim())
    .join(" ")
    .trim();

  if (!ownerEmail || !ownerEmail.trim()) {
    chatDebug("[advisor/object] owner_email not found in session");
    return null;
  }
  if (!orgName || !orgName.trim()) {
    chatDebug("[advisor/object] org_name not found in session");
    return null;
  }

  const ctx = {
    orgId,
    actorUserId,
    role,
  };

  try {
    // When the advisor was opened with ?parent=objectid, parentId is the parent object's id;
    // set parent_id so the resulting ObjectRecord is linked to that parent.
    const created = await createObjectRecord(prisma, ctx, {
      name: extracted.name,
      owner_email: ownerEmail.trim(),
      owner_name: ownerName || "User",
      org_name: orgName.trim(),
      template_id: promptId,
      parent_id: parentId != null && parentId > 0 ? parentId : null,
      fields_json: extracted.fieldsJson,
      description: extracted.description,
    });
    return { id: created.id, name: created.name };
  } catch (e) {
    console.error("[advisor/object] failed to create ObjectRecord", e);
    return null;
  }
}
