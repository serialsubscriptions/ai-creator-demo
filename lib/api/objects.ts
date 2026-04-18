// lib/api/objects.ts — client helpers for ObjectRecord API

export type ObjectListItem = { id: number; name: string };

export async function listObjectsByOutputType(
  outputType: string,
  options?: { parentId?: number | null }
): Promise<ObjectListItem[]> {
  const params = new URLSearchParams({ outputType });
  if (options?.parentId != null && options.parentId > 0) {
    params.set('parentId', String(options.parentId));
  }
  const res = await fetch(`/api/v1/objects?${params.toString()}`, {
    credentials: 'include',
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Failed to list objects (${res.status} ${res.statusText})`);
  }
  return res.json();
}

export interface ObjectRecordResponse {
  id: number;
  owner_id: number;
  org_id: number;
  owner_email: string;
  owner_name: string;
  org_name: string;
  name: string;
  template_id: number | null;
  parent_id: number | null;
  fields_json: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  template?: { id: number; name: string; output_type: string | null } | null;
  parent?: { id: number; name: string } | null;
}

export async function getObject(id: string | number): Promise<ObjectRecordResponse> {
  const res = await fetch(`/api/v1/objects/${id}`, { credentials: 'include' });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Failed to load object (${res.status} ${res.statusText})`);
  }
  return res.json();
}

export type UpdateObjectData = {
  name?: string;
  owner_email?: string;
  owner_name?: string;
  org_name?: string;
  template_id?: number | null;
  parent_id?: number | null;
  fields_json?: string | null;
  description?: string | null;
};

export async function updateObject(
  id: string | number,
  data: UpdateObjectData
): Promise<ObjectRecordResponse> {
  const res = await fetch(`/api/v1/objects/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      (err as { error?: string }).error || `Failed to update object (${res.status} ${res.statusText})`
    );
  }
  return res.json();
}

export async function deleteObject(id: string | number): Promise<void> {
  const res = await fetch(`/api/v1/objects/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      (err as { error?: string }).error || `Failed to delete object (${res.status} ${res.statusText})`
    );
  }
}
