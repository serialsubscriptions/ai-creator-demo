// lib/api/prompts.ts

export type AdvisorPromptStatus = 'draft' | 'active' | 'archive';

export type CreatePromptData = {
  category_id: number;
  name: string;
  prompt: string;
  status?: AdvisorPromptStatus;
  owner_email?: string;
  owner_name?: string;
  create_output?: boolean;
  output_type?: string | null;
  output_parent_type?: string | null;
};

export async function createPrompt(data: CreatePromptData): Promise<{
  id: number;
  name: string;
  category_id: number | null;
  status: string;
}> {
  const res = await fetch('/api/v1/prompts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      category_id: data.category_id,
      name: data.name,
      prompt: data.prompt,
      ...(data.status != null && { status: data.status }),
      ...(data.owner_email != null && { owner_email: data.owner_email }),
      ...(data.owner_name != null && { owner_name: data.owner_name }),
      ...(data.create_output != null && { create_output: data.create_output }),
      ...(data.output_type !== undefined && { output_type: data.output_type }),
      ...(data.output_parent_type !== undefined && { output_parent_type: data.output_parent_type }),
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      (errorData as { error?: string }).error ||
        `Failed to create prompt (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

export type Prompt = {
  id: number;
  name: string;
  prompt: string;
  status: string;
  category_id: number | null;
  owner_email: string;
  owner_name: string;
  sort_id: number;
  required_objects: string | null;
  create_output: boolean;
  output_type: string | null;
  output_fields_json: string | null;
  output_parent_type: string | null;
  next_template_id: number | null;
  category?: { id: number; name: string } | null;
  next_template?: { id: number; name: string } | null;
};

export async function getPrompt(id: number): Promise<Prompt> {
  const res = await fetch(`/api/v1/prompts/${id}`, {
    credentials: 'include',
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      (errorData as { error?: string }).error ||
        `Failed to load prompt (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}

export type UpdatePromptData = {
  name?: string;
  prompt?: string;
  status?: AdvisorPromptStatus;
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
};

export async function updatePrompt(
  id: number,
  data: UpdatePromptData
): Promise<Prompt> {
  const res = await fetch(`/api/v1/prompts/${id}`, {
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
        `Failed to update prompt (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}
