// lib/api/advisor.ts

export type AdvisorPromptMeta = {
  id: number;
  name: string;
  status: string;
  output_parent_type: string | null;
};

export async function getAdvisorPrompt(promptId: string | number): Promise<AdvisorPromptMeta> {
  const res = await fetch(`/api/v1/advisor/${promptId}`, {
    credentials: "include",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      text || `Failed to load advisor prompt (${res.status} ${res.statusText})`
    );
  }

  return res.json();
}
