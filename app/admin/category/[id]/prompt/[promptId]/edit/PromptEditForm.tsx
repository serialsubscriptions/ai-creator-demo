'use client';

import { FormEvent, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { updatePrompt, type AdvisorPromptStatus } from '@/lib/api/prompts';
import AssetFieldsEditor, {
  type AssetFieldRow,
  jsonToRows,
  rowsToJson,
  validateAssetFieldsJson,
} from './AssetFieldsEditor';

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
const fieldsetStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  border: 'none',
  margin: 0,
  padding: 0,
};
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

const NAME_ROW: AssetFieldRow = { key: 'Name', type: 'text', textValue: '', listValues: [] };

function ensureNameRow(rows: AssetFieldRow[]): AssetFieldRow[] {
  if (rows.length > 0 && rows[0].key === 'Name') return rows;
  const existing = rows.find((r) => r.key === 'Name');
  if (existing) {
    return [existing, ...rows.filter((r) => r.key !== 'Name')];
  }
  return [{ ...NAME_ROW }, ...rows];
}

type Props = {
  categoryId: number;
  promptId: number;
  initialName: string;
  initialPrompt: string;
  initialStatus: AdvisorPromptStatus;
  initialCreateOutput: boolean;
  initialOutputType?: string;
  initialOutputParentType?: string;
  availableOutputTypesForParent: string[];
  availableOutputTypesForRequired: string[];
  initialRequiredObjects: string[];
  initialOutputFieldsJson?: string;
};

export default function PromptEditForm({
  categoryId,
  promptId,
  initialName,
  initialPrompt,
  initialStatus,
  initialCreateOutput = false,
  initialOutputType = '',
  initialOutputParentType = '',
  availableOutputTypesForParent,
  availableOutputTypesForRequired,
  initialRequiredObjects,
  initialOutputFieldsJson = '',
}: Props) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [prompt, setPrompt] = useState(initialPrompt);
  const [status, setStatus] = useState<AdvisorPromptStatus>(initialStatus);
  const [createOutput, setCreateOutput] = useState(initialCreateOutput);
  const [outputType, setOutputType] = useState(initialOutputType);
  const [outputParentType, setOutputParentType] = useState(initialOutputParentType);
  const [requiredObjects, setRequiredObjects] = useState<Set<string>>(
    () => new Set(initialRequiredObjects)
  );
  const [assetFields, setAssetFields] = useState<AssetFieldRow[]>(() => {
    const rows = jsonToRows(initialOutputFieldsJson);
    return initialCreateOutput ? ensureNameRow(rows) : rows;
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (createOutput) {
      setAssetFields((prev) => ensureNameRow(prev));
    }
  }, [createOutput]);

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
    let outputFieldsToSend: string | null = null;
    if (createOutput) {
      if (!assetFields.some((r) => r.key === 'Name')) {
        setError('A "Name" field is required when Create asset is enabled.');
        return;
      }
      const json = rowsToJson(assetFields);
      if (json) {
        const validationError = validateAssetFieldsJson(json);
        if (validationError) {
          setError(`Asset fields: ${validationError}`);
          return;
        }
      }
      outputFieldsToSend = json || null;
    }

    setSubmitting(true);
    try {
      await updatePrompt(promptId, {
        name: name.trim(),
        prompt: prompt.trim(),
        status,
        create_output: createOutput,
        output_type: createOutput ? (outputType.trim() || null) : null,
        output_parent_type: createOutput ? (outputParentType.trim() || null) : null,
        output_fields_json: outputFieldsToSend,
        required_objects:
          requiredObjects.size > 0
            ? [...requiredObjects].sort().join(', ')
            : null,
      });
      router.push(`/admin/category/${categoryId}`);
    } catch (err: unknown) {
      console.error('Error updating advisor prompt:', err);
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

      <div style={fieldStyle}>
        <label htmlFor="name" style={labelStyle}>
          Name *
        </label>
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
        <label htmlFor="prompt" style={labelStyle}>
          Prompt *
        </label>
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

      <div style={fieldStyle}>
        <label style={legendStyle}>Require assets?</label>
        <p
          style={{
            margin: '0 0 8px 0',
            fontSize: '0.8125rem',
            color: 'var(--md-sys-color-on-surface-variant)',
          }}
        >
          Select asset types that must exist before this prompt can run.
        </p>
        <div
          style={{
            maxHeight: 200,
            overflowY: 'auto',
            padding: '12px 16px',
            border: '1px solid var(--md-sys-color-outline)',
            borderRadius: 8,
            backgroundColor: 'var(--md-sys-color-surface)',
          }}
        >
          {availableOutputTypesForRequired.length === 0 ? (
            <span
              style={{
                fontSize: '0.875rem',
                color: 'var(--md-sys-color-on-surface-variant)',
              }}
            >
              No asset types defined yet.
            </span>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {availableOutputTypesForRequired.map((outputType) => (
                <label
                  key={outputType}
                  style={{
                    ...radioLabelStyle,
                    margin: 0,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={requiredObjects.has(outputType)}
                    onChange={(e) => {
                      setRequiredObjects((prev) => {
                        const next = new Set(prev);
                        if (e.target.checked) {
                          next.add(outputType);
                        } else {
                          next.delete(outputType);
                        }
                        return next;
                      });
                    }}
                  />
                  {outputType}
                </label>
              ))}
            </div>
          )}
        </div>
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
                placeholder="e.g. summary, outline"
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
            <div style={{ ...fieldStyle, marginTop: 8 }}>
              <label style={labelStyle}>Asset fields</label>
              <AssetFieldsEditor value={assetFields} onChange={setAssetFields} />
            </div>
          </>
        )}
      </div>

      <div style={actionsStyle}>
        <md-filled-button
          type="submit"
          disabled={submitting}
        >
          {submitting ? 'Saving…' : 'Save'}
        </md-filled-button>
        <md-text-button
          type="button"
          onClick={() => router.push(`/admin/category/${categoryId}`)}
        >
          Cancel
        </md-text-button>
      </div>
    </form>
  );
}
