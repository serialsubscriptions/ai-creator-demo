// app/advisor/[id]/page.tsx

import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  authorizeFromHeaders,
  buildServiceContext,
  WRITE_ROLES,
} from "@/lib/auth/requireAuth";
import { getAdvisorPromptById } from "@/services/advisor-prompt.service";
import { getObjectRecordById } from "@/services/object.service";
import { AdvisorChat } from "../components/AdvisorChat";
import { ParentSelector } from "../components/ParentSelector";
import { ObjectRequirementsSelector } from "../components/ObjectRequirementsSelector";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList);
  if (!auth.authorized) {
    return { title: "Advisor | AI Creator" };
  }

  const ctx = buildServiceContext(auth);
  const { id } = await params;
  const promptId = parseInt(id, 10);
  if (isNaN(promptId)) {
    return { title: "Advisor | AI Creator" };
  }

  const prompt = await getAdvisorPromptById(auth.config.prisma, ctx, promptId);
  if (!prompt) {
    return { title: "Advisor | AI Creator" };
  }

  return { title: `${prompt.name} | AI Creator` };
}

export default async function AdvisorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList, { roles: WRITE_ROLES });
  if (!auth.authorized) {
    redirect("/");
  }

  const ctx = buildServiceContext(auth);
  const { id } = await params;
  const promptId = parseInt(id, 10);
  if (isNaN(promptId)) {
    redirect("/");
  }

  const prompt = await getAdvisorPromptById(auth.config.prisma, ctx, promptId);
  if (!prompt) {
    redirect("/");
  }

  const resolvedSearchParams = await searchParams;
  const parentParam = resolvedSearchParams?.parent;
  const parentId =
    typeof parentParam === "string" && parentParam.trim()
      ? parseInt(parentParam.trim(), 10)
      : null;

  const objsParam = resolvedSearchParams?.objs;
  const objsRaw =
    typeof objsParam === "string"
      ? objsParam
      : Array.isArray(objsParam)
        ? objsParam[0]
        : undefined;
  const currentObjs = (objsRaw ?? "")
    .split(",")
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !Number.isNaN(n) && n > 0);

  const requiredTypes = (prompt.required_objects ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const hasOutputParentType =
    prompt.output_parent_type != null && prompt.output_parent_type.trim() !== "";

  if (hasOutputParentType) {
    if (parentId == null || Number.isNaN(parentId)) {
      return (
        <ParentSelector
          promptId={id}
          outputParentType={prompt.output_parent_type!.trim()}
        />
      );
    }

    const parentObject = await getObjectRecordById(
      auth.config.prisma,
      ctx,
      parentId
    );
    const parentTypeMatch =
      parentObject?.template?.output_type?.trim() ===
      prompt.output_parent_type?.trim();
    if (!parentObject || !parentTypeMatch) {
      return (
        <ParentSelector
          promptId={id}
          outputParentType={prompt.output_parent_type!.trim()}
        />
      );
    }
  }

  const nextRequiredIndex = requiredTypes.findIndex((_, i) => !currentObjs[i]);
  if (nextRequiredIndex >= 0) {
    return (
      <ObjectRequirementsSelector
        promptId={id}
        promptName={prompt.name}
        parentId={parentId}
        requiredTypes={requiredTypes}
        currentObjs={currentObjs}
        nextIndex={nextRequiredIndex}
      />
    );
  }

  return (
    <AdvisorChat
      promptId={id}
      parentId={parentId ?? undefined}
      selectedObjectIds={currentObjs.length > 0 ? currentObjs : undefined}
    />
  );
}
