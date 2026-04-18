// lib/api/categories.ts
// org_name and owner_email are set by the backend from JWT claims (organization_name, email).

export type CategoryStatus = 'draft' | 'active' | 'archive';

export type CreateCategoryData = {
  name: string;
  status?: CategoryStatus;
};

export async function createCategory(data: CreateCategoryData): Promise<{ id: number; name: string }> {
  const res = await fetch('/api/v1/categories', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      name: data.name,
      ...(data.status != null && { status: data.status }),
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      (errorData as { error?: string }).error ||
        `Failed to create category (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

export type Category = {
  id: number;
  name: string;
  status: CategoryStatus;
  owner_email?: string | null;
};

export async function getCategory(id: number): Promise<Category> {
  const res = await fetch(`/api/v1/categories/${id}`, {
    credentials: 'include',
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      (errorData as { error?: string }).error ||
        `Failed to load category (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

export type UpdateCategoryData = {
  name?: string;
  status?: CategoryStatus;
};

export async function updateCategory(
  id: number,
  data: UpdateCategoryData
): Promise<Category> {
  const res = await fetch(`/api/v1/categories/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      (errorData as { error?: string }).error ||
        `Failed to update category (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

/**
 * Update category order. order is the list of category ids in the desired sort order.
 */
export async function updateCategoryOrder(order: number[]): Promise<void> {
  const res = await fetch('/api/v1/categories/sort', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({ order }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      (errorData as { error?: string }).error ||
        `Failed to update order (${res.status} ${res.statusText})`
    );
  }
}
