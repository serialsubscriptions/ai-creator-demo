'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createPrompt, type AdvisorPromptStatus } from '@/lib/api/prompts';

const formStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };
const errorStyle: React.CSSProperties = {
  padding: '8px 12px',
  border: '1px solid var(--md-sys-color-error)',
  backgroundColor: 'var(--md-sys-color-error-container)',
  color: 'var(--md-sys-color-on-error-container)',
  borderRadius: 8,
  fontSize: '0.875rem',
};
const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4 };
const labelStyle: React.CSSProperties = {
  fontSize: '0.875rem',
  fontWeight: 500,
  color: 'var(--md-sys-color-on-surface)',
};
const inputBaseStyle: React.CSSProperties = {
  padding: '10px 16px',
  border: '1px solid var(--md-sys-color-outline)',
  borderRadius: 4,
  fontSize: '0.875rem',
  fontFamily: 'var(--md-ref-typeface-plain)',
  backgroundColor: 'var(--md-sys-color-surface)',
  color: 'var(--md-sys-color-on-surface)',
};
const mutedTextStyle: React.CSSProperties = {
  fontSize: '0.875rem',
  color: 'var(--md-sys-color-on-surface-variant)',
};
const fieldsetStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8, border: 'none', margin: 0, padding: 0 };
const legendStyle: React.CSSProperties = { ...labelStyle, marginBottom: 4 };
const radioGroupStyle: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 16 };
const radioLabelStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  cursor: 'pointer',
  fontSize: '0.875rem',
  color: 'var(--md-sys-color-on-surface)',
};
const checkboxLabelStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  cursor: 'pointer',
  fontSize: '0.875rem',
  fontWeight: 500,
  color: 'var(--md-sys-color-on-surface)',
};
const actionsStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 };

const STATUS_OPTIONS: { value: AdvisorPromptStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'archive', label: 'Archive' },
];

type Props = {
  categoryId: number;
  categoryName: string;
  availableOutputTypesForParent: string[];
};

export default function PromptCreateForm({ categoryId, categoryName, availableOutputTypesForParent }: Props) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [status, setStatus] = useState<AdvisorPromptStatus>('draft');
  const [createOutput, setCreateOutput] = useState(false);
  const [outputType, setOutputType] = useState('');
  const [outputParentType, setOutputParentType] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Name is required.');
      return;
    }
    if (!prompt.trim()) {
      setError('Prompt content is required.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createPrompt({
        category_id: categoryId,
        name: name.trim(),
        prompt: prompt.trim(),
        status,
        create_output: createOutput,
        output_type: createOutput ? (outputType.trim() || null) : null,
        output_parent_type: createOutput ? (outputParentType.trim() || null) : null,
      });
      router.push(`/admin/category/${categoryId}/prompt/${created.id}/edit`);
    } catch (err: unknown) {
      console.error('Error creating advisor prompt:', err);
      setError(
        err instanceof Error ? err.message : 'An unexpected error occurred.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={formStyle}>
      {error && <div style={errorStyle}>{error}</div>}

      <p style={mutedTextStyle}>
        Creating prompt in category: <strong style={{ color: 'var(--md-sys-color-on-surface)' }}>{categoryName}</strong>
      </p>

      <div style={fieldStyle}>
        <label htmlFor="name" style={labelStyle}>Name *</label>
        <input
          id="name"
          name="name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={inputBaseStyle}
          placeholder="Prompt name"
        />
      </div>

      <div style={fieldStyle}>
        <label style={checkboxLabelStyle}>
          <input
            type="checkbox"
            checked={createOutput}
            onChange={(e) => setCreateOutput(e.target.checked)}
          />
          Create asset
        </label>
        <p
          style={{
            margin: '4px 0 0 0',
            fontSize: '0.8125rem',
            color: 'var(--md-sys-color-on-surface-variant)',
            lineHeight: 1.5,
          }}
        >
          Choose Create asset if your prompt is supposed to create something useful that you will reuse.
          For example, if the prompt is called &ldquo;Define a Product&rdquo;, the resulting asset may
          be &ldquo;Product&rdquo;. A &ldquo;Product&rdquo; asset would be created as a result of
          chatting with the prompt.
        </p>

        {createOutput && (
          <>
            <div style={{ ...fieldStyle, marginTop: 8 }}>
              <label htmlFor="output_type" style={labelStyle}>
                Asset name
              </label>
              <input
                id="output_type"
                name="output_type"
                type="text"
                value={outputType}
                onChange={(e) => setOutputType(e.target.value)}
                style={inputBaseStyle}
                placeholder="e.g. Product, Strategy"
              />
            </div>
            <div style={{ ...fieldStyle, marginTop: 8 }}>
              <label htmlFor="output_parent_type" style={labelStyle}>
                Asset is a child of
              </label>
              <select
                id="output_parent_type"
                name="output_parent_type"
                value={outputParentType}
                onChange={(e) => setOutputParentType(e.target.value)}
                style={inputBaseStyle}
              >
                <option value="">—</option>
                {availableOutputTypesForParent.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>

      <div style={fieldStyle}>
        <label htmlFor="prompt" style={labelStyle}>Prompt *</label>
        <textarea
          id="prompt"
          name="prompt"
          required
          rows={8}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          style={{ ...inputBaseStyle, fontFamily: 'ui-monospace, monospace' }}
          placeholder="Enter the advisor prompt text..."
        />
      </div>

      <fieldset style={fieldsetStyle}>
        <legend style={legendStyle}>Status</legend>
        <div style={radioGroupStyle}>
          {STATUS_OPTIONS.map((opt) => (
            <label key={opt.value} style={radioLabelStyle}>
              <input
                type="radio"
                name="status"
                value={opt.value}
                checked={status === opt.value}
                onChange={() => setStatus(opt.value)}
              />
              {opt.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div style={actionsStyle}>
        <md-filled-button type="submit" disabled={submitting} trailingIcon hasIcon>
          {submitting ? 'Creating…' : 'Next'}
          <svg slot="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8-8-8z" fill="currentColor" />
          </svg>
        </md-filled-button>
        <md-text-button type="button" onClick={() => router.push(`/admin/category/${categoryId}`)}>
          Cancel
        </md-text-button>
      </div>
    </form>
  );
}
