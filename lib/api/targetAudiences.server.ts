// lib/api/targetAudiences.server.ts
// Server-side API helpers for making internal HTTP calls

import { getRequestConfig } from "@/lib/config/requestConfig";

export type CreateTargetAudienceData = {
  brandId: number;
  name: string;
  description?: string | null;
};

/**
 * Server-side function to create a target audience
 * Makes an internal HTTP call to the API endpoint
 */
export async function createTargetAudienceServer(
  req: Request,
  data: CreateTargetAudienceData
): Promise<unknown[] | null> {
  try {
    const cookieHeader = req.headers.get("cookie") || undefined;
    const { apiUrl } = await getRequestConfig(req);

    if (!apiUrl) {
      console.error(
        "Unable to determine API URL for target audience creation"
      );
      return null;
    }

    const response = await fetch(`${apiUrl}/api/v1/target-audiences`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookieHeader && { Cookie: cookieHeader }),
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      let errJson: { error?: string } = { error: "Unknown error" };
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        try {
          const text = await response.text();
          if (text) {
            errJson = JSON.parse(text);
          }
        } catch {
          // If parsing fails, use default error
        }
      }
      console.error(
        "Failed to create target audience",
        response.status,
        errJson
      );
      return null;
    }

    const contentType = response.headers.get("content-type");
    let created: unknown = null;
    if (contentType && contentType.includes("application/json")) {
      try {
        const text = await response.text();
        if (text) {
          created = JSON.parse(text);
        }
      } catch (e) {
        console.error("Error parsing target audience response:", e);
      }
    }
    if (!created) {
      return null;
    }

    return Array.isArray(created) ? created : [created];
  } catch (e) {
    console.error("Error creating target audience", e);
    return null;
  }
}

export type UpdateTargetAudienceData = {
  name?: string;
  description?: string | null;
};

/**
 * Server-side function to update a target audience
 * Makes an internal HTTP call to the API endpoint
 */
export async function updateTargetAudienceServer(
  req: Request,
  targetAudienceId: number,
  data: UpdateTargetAudienceData
): Promise<{ id: number; name: string; description: string } | null> {
  try {
    const cookieHeader = req.headers.get("cookie") || undefined;
    const { apiUrl } = await getRequestConfig(req);

    if (!apiUrl) {
      console.error("Unable to determine API URL for target audience update");
      return null;
    }

    const response = await fetch(`${apiUrl}/api/v1/target-audiences/${targetAudienceId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(cookieHeader && { Cookie: cookieHeader }),
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const errJson = await response
        .json()
        .catch(() => ({ error: "Unknown error" }));
      console.error("Failed to update target audience", response.status, errJson);
      return null;
    }

    const updated = await response.json().catch(() => null);
    if (!updated || typeof updated !== 'object') {
      return null;
    }

    const updatedObj = updated as Record<string, unknown>;
    return {
      id: (typeof updatedObj.id === 'number' ? updatedObj.id : targetAudienceId),
      name: (typeof updatedObj.name === 'string' ? updatedObj.name : data.name ?? ""),
      description: (typeof updatedObj.description === 'string' ? updatedObj.description : data.description ?? ""),
    };
  } catch (e) {
    console.error("Error updating target audience", e);
    return null;
  }
}

