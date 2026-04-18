// lib/api/brands.server.ts
// Server-side API helpers for making internal HTTP calls

import { getRequestConfig } from "@/lib/config/requestConfig";

export type UpdateBrandData = {
  name?: string;
  description?: string | null;
};

/**
 * Server-side function to update a brand
 * Makes an internal HTTP call to the API endpoint
 */
export async function updateBrandServer(
  req: Request,
  brandId: number,
  data: UpdateBrandData
): Promise<{ id: number; name: string; description: string } | null> {
  try {
    const cookieHeader = req.headers.get("cookie") || undefined;
    const { apiUrl } = await getRequestConfig(req);

    if (!apiUrl) {
      console.error("Unable to determine API URL for brand update");
      return null;
    }

    const response = await fetch(`${apiUrl}/api/v1/brands/${brandId}`, {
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
      console.error("Failed to update brand", response.status, errJson);
      return null;
    }

    const updated = await response.json().catch(() => null);
    if (!updated || typeof updated !== 'object') {
      return null;
    }

    const updatedObj = updated as Record<string, unknown>;
    return {
      id: (typeof updatedObj.id === 'number' ? updatedObj.id : brandId),
      name: (typeof updatedObj.name === 'string' ? updatedObj.name : data.name ?? ""),
      description: (typeof updatedObj.description === 'string' ? updatedObj.description : data.description ?? ""),
    };
  } catch (e) {
    console.error("Error updating brand", e);
    return null;
  }
}

