// lib/api/targetAudiences.ts

import type { TargetAudience } from "@/types/brand";

export async function getTargetAudience(
  targetAudienceId: string | number
): Promise<TargetAudience> {
  const res = await fetch(`/api/v1/target-audiences/${targetAudienceId}`, {
    credentials: "include",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      text ||
        `Failed to load target audience (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

export async function listTargetAudiences(
  brandId?: number | string
): Promise<TargetAudience[]> {
  const url = brandId
    ? `/api/v1/target-audiences?brandId=${brandId}`
    : `/api/v1/target-audiences`;

  const res = await fetch(url, {
    credentials: "include",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      text ||
        `Failed to load target audiences (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

export type CreateTargetAudienceData = {
  brandId: number;
  name: string;
  description?: string | null;
};

export async function createTargetAudience(
  data: CreateTargetAudienceData
): Promise<TargetAudience> {
  const res = await fetch(`/api/v1/target-audiences`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      (errorData as { error?: string }).error ||
        `Failed to create target audience (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

export type UpdateTargetAudienceData = {
  name?: string;
  description?: string | null;
};

export async function updateTargetAudience(
  targetAudienceId: string | number,
  data: UpdateTargetAudienceData
): Promise<TargetAudience> {
  const res = await fetch(`/api/v1/target-audiences/${targetAudienceId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      (errorData as { error?: string }).error ||
        `Failed to update target audience (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

export async function deleteTargetAudience(
  targetAudienceId: string | number
): Promise<void> {
  const res = await fetch(`/api/v1/target-audiences/${targetAudienceId}`, {
    method: "DELETE",
    credentials: "include",
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      (errorData as { error?: string }).error ||
        `Failed to delete target audience (${res.status} ${res.statusText})`
    );
  }
}

