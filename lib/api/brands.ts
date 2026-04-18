// lib/api/brands.ts

import type { Brand } from "@/types/brand";

export async function getBrand(brandId: string | number): Promise<Brand> {
  const res = await fetch(`/api/v1/brands/${brandId}`, {
    credentials: "include",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      text || `Failed to load brand (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

export async function listBrands(): Promise<Brand[]> {
  const res = await fetch(`/api/v1/brands`, {
    credentials: "include",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      text || `Failed to load brands (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

export type CreateBrandData = {
  name: string;
  description?: string | null;
};

export async function createBrand(data: CreateBrandData): Promise<Brand> {
  const res = await fetch(`/api/v1/brands`, {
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
        `Failed to create brand (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

export type UpdateBrandData = {
  name?: string;
  description?: string | null;
};

export async function updateBrand(
  brandId: string | number,
  data: UpdateBrandData
): Promise<Brand> {
  const res = await fetch(`/api/v1/brands/${brandId}`, {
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
        `Failed to update brand (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

export async function deleteBrand(brandId: string | number): Promise<void> {
  const res = await fetch(`/api/v1/brands/${brandId}`, {
    method: "DELETE",
    credentials: "include",
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      (errorData as { error?: string }).error ||
        `Failed to delete brand (${res.status} ${res.statusText})`
    );
  }
}

