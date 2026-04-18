'use client';

import { FormEvent, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { updateObject } from '@/lib/api/objects';

const EMPTY_OBJECT_PLACEHOLDER = '{\n  \n}';
const EMPTY_OBJECT_CURSOR_POS = 4;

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
const labelStyle: React.CSSProperties = { fontSize: '0.875rem', fontWeight: 500, color: 'var(--md-sys-color-on-surface)' };
const inputBaseStyle: React.CSSProperties = {
  padding: '10px 16px',
  border: '1px solid var(--md-sys-color-outline)',
  borderRadius: 4,
  fontSize: '0.875rem',
  fontFamily: 'var(--md-ref-typeface-plain)',
  backgroundColor: 'var(--md-sys-color-surface)',
  color: 'var(--md-sys-color-on-surface)',
};
const fieldHeaderStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 };
const actionsStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 };

function tryFormatJson(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;
  try {
    const parsed = JSON.parse(trimmed);
    const str = JSON.stringify(parsed, null, 2);
    if (str === '{}') return EMPTY_OBJECT_PLACEHOLDER;
    return str;
  } catch {
    return raw;
  }
}

function validateJson(value: string): { valid: true } | { valid: false; message: string } {
  const trimmed = value.trim();
  if (!trimmed) return { valid: true };
  try {
    JSON.parse(trimmed);
    return { valid: true };
  } catch (err) {
    return {
      valid: false,
      message: err instanceof Error ? err.message : 'Invalid JSON',
    };
  }
}

const BRACKET_PAIRS: Record<string, string> = {
  '{': '}',
  '[': ']',
  '"': '"',
};

function positionAfterFormat(formatted: string, cursorLineBefore: number): number {
  const lines = formatted.split('\n');
  if (lines.length === 0) return 0;
  const targetLine = Math.min(cursorLineBefore, lines.length - 1);
  let pos = 0;
  for (let i = 0; i < targetLine; i++) pos += lines[i].length + 1;
  return pos;
}

function handleJsonTextareaKeyDown(
  e: React.KeyboardEvent<HTMLTextAreaElement>,
  value: string,
  setValue: (v: string) => void,
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
) {
  const el = e.target as HTMLTextAreaElement;
  const start = el.selectionStart;
  const end = el.selectionEnd;
  const nextChar = value[start] ?? '';

  if (e.key === 'Enter') {
    const cursorLineBefore = (value.slice(0, start).match(/\n/g) || []).length;
    const cursorLineAfter = cursorLineBefore + 1;
    setTimeout(() => {
      const currentValue = textareaRef.current?.value ?? value;
      const formatted = tryFormatJson(currentValue);
      setValue(formatted);
      const newPos =
        formatted === EMPTY_OBJECT_PLACEHOLDER
          ? EMPTY_OBJECT_CURSOR_POS
          : positionAfterFormat(formatted, cursorLineAfter);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = newPos;
          textareaRef.current.focus();
        }
      });
    }, 0);
    return;
  }

  const closing = BRACKET_PAIRS[e.key];
  if (closing !== undefined) {
    e.preventDefault();
    const before = value.slice(0, start);
    const after = value.slice(end);
    setValue(before + e.key + closing + after);
    const newCursor = start + 1;
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.selectionStart = textareaRef.current.selectionEnd = newCursor;
        textareaRef.current.focus();
      }
    });
    return;
  }

  if (e.key === '}' || e.key === ']' || e.key === '"') {
    if (nextChar === e.key) {
      e.preventDefault();
      el.setSelectionRange(start + 1, start + 1);
    }
  }
}

interface ObjectEditFormProps {
  objectId: string;
  initialName: string;
  initialDescription: string;
  initialFieldsJson: string;
}

export default function ObjectEditForm({
  objectId,
  initialName,
  initialDescription,
  initialFieldsJson,
}: ObjectEditFormProps) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [fieldsJson, setFieldsJson] = useState(initialFieldsJson);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const jsonTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const jsonValidation = validateJson(fieldsJson);
  const canSave = jsonValidation.valid;

  function handleFormatJson() {
    const formatted = tryFormatJson(fieldsJson);
    setFieldsJson(formatted);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Name is required.');
      return;
    }
    if (!canSave) {
      setError('Attributes must be valid JSON or empty.');
      return;
    }
    setSubmitting(true);
    try {
      await updateObject(objectId, {
        name: name.trim(),
        description: description.trim() || null,
        fields_json: fieldsJson.trim() || null,
      });
      router.push(`/object/${objectId}`);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={formStyle}>
      {error && <div style={errorStyle}>{error}</div>}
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
        />
      </div>
      <div style={fieldStyle}>
        <label htmlFor="description" style={labelStyle}>Description</label>
        <textarea
          id="description"
          name="description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          style={{ ...inputBaseStyle, resize: 'vertical' }}
        />
      </div>
      <div style={fieldStyle}>
        <div style={fieldHeaderStyle}>
          <label htmlFor="fields_json" style={labelStyle}>Attributes (JSON)</label>
          <md-text-button type="button" onClick={handleFormatJson}>
            Format
          </md-text-button>
        </div>
        <textarea
          ref={jsonTextareaRef}
          id="fields_json"
          name="fields_json"
          rows={12}
          value={fieldsJson}
          onChange={(e) => setFieldsJson(e.target.value)}
          onKeyDown={(e) =>
            handleJsonTextareaKeyDown(e, fieldsJson, setFieldsJson, jsonTextareaRef)
          }
          style={{
            ...inputBaseStyle,
            fontFamily: 'ui-monospace, monospace',
            backgroundColor: 'var(--md-sys-color-surface-container-low)',
            borderColor: !jsonValidation.valid && fieldsJson.trim() ? 'var(--md-sys-color-error)' : undefined,
          }}
          placeholder='e.g. {"key": "value"}'
          spellCheck={false}
        />
        {!jsonValidation.valid && fieldsJson.trim() && (
          <p style={{ fontSize: '0.875rem', color: 'var(--md-sys-color-error)', marginTop: 4 }} role="alert">
            {jsonValidation.message}
          </p>
        )}
      </div>
      <div style={actionsStyle}>
        <md-filled-button type="submit" disabled={submitting || !canSave}>
          {submitting ? 'Saving…' : 'Save Changes'}
        </md-filled-button>
        <md-text-button type="button" onClick={() => router.push(`/object/${objectId}`)}>
          Cancel
        </md-text-button>
      </div>
    </form>
  );
}
