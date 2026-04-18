// lib/chat/brandPersistence.ts

import { updateBrandServer } from "@/lib/api/brands.server";
import {
  createTargetAudienceServer,
  updateTargetAudienceServer,
} from "@/lib/api/targetAudiences.server";
import type { BrandData } from "./types";

export async function updateBrandFromBrandData(
  req: Request,
  brandId: number,
  brand: BrandData,
): Promise<{ id: number; name: string; description: string } | null> {
  try {
    const baseDescription = (brand.description || "").trim();
    const targetAudience = (brand.targetAudience || "").trim();

    const summaryLines: string[] = [];

    // Section 1: Brand Description
    summaryLines.push("Brand Description");
    summaryLines.push("");

    if (baseDescription) {
      summaryLines.push(baseDescription);
    } else {
      summaryLines.push("No detailed description was provided.");
    }

    if (targetAudience) {
      summaryLines.push("");
      summaryLines.push(`Primary target audience: ${targetAudience}`);
    }

    summaryLines.push("");
    summaryLines.push("Brand Offerings (products/services)");
    summaryLines.push("");

    if (baseDescription) {
      summaryLines.push(
        "Based on the collected information, this brand primarily provides products and/or services related to:",
      );
      summaryLines.push(baseDescription);
    } else {
      summaryLines.push(
        "The specific products and services have not been fully detailed yet, but they align with the overall brand positioning described above.",
      );
    }

    const description = summaryLines.join("\n");

    return await updateBrandServer(req, brandId, {
      name: brand.brandName,
      description,
    });
  } catch (e) {
    console.error("Error updating brand", e);
    return null;
  }
}

export async function createTargetAudiencesForBrand(
  req: Request,
  brandId: number,
  brand: BrandData,
): Promise<unknown[] | null> {
  try {
    const targetAudienceText = (brand.targetAudience || "").trim();
    const targetAudienceNameText = (
      brand.targetAudienceName ||
      brand.targetAudience ||
      ""
    ).trim();

    if (!targetAudienceNameText && !targetAudienceText) {
      return null;
    }

    const name = targetAudienceNameText.slice(0, 255);
    const description = targetAudienceText || targetAudienceNameText;

    return await createTargetAudienceServer(req, {
      brandId,
      name,
      description,
    });
  } catch (e) {
    console.error("Error creating target audience", e);
    return null;
  }
}

export async function updateTargetAudienceFromPhase2(
  req: Request,
  targetAudienceId: number,
  profileMarkdown: string,
  existingName?: string
): Promise<{ id: number; name: string; description: string } | null> {
  try {
    // Extract name from profile heading if available, otherwise use existing name
    // Profile heading format: "## Target Audience Profile — {name}"
    const nameMatch = profileMarkdown.match(
      /##\s+Target\s+Audience\s+Profile\s+—\s+(.+?)(?:\n|$)/i
    );
    const name = nameMatch
      ? nameMatch[1].trim().slice(0, 255)
      : existingName || "Target Audience";

    // Use the full profile markdown as the description
    const description = profileMarkdown.trim();

    return await updateTargetAudienceServer(req, targetAudienceId, {
      name,
      description,
    });
  } catch (e) {
    console.error("Error updating target audience from Phase 2", e);
    return null;
  }
}

