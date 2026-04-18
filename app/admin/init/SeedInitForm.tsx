'use client';

import { useState } from 'react';
import type { CSSProperties } from 'react';

type SeedItemAction = 'created' | 'updated';

type SeedCategoryResult = {
  name: string;
  action: SeedItemAction;
  id: number;
};

type SeedPromptResult = {
  category: string;
  name: string;
  action: SeedItemAction;
  id: number;
  output_type: string;
  output_parent_type: string | null;
};

type SeedResult = {
  categories: {
    created: number;
    updated: number;
    details: SeedCategoryResult[];
  };
  prompts: {
    created: number;
    updated: number;
    details: SeedPromptResult[];
  };
};

const actionsRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 12,
};
const buttonStyle: CSSProperties = {
  padding: '10px 24px',
  borderRadius: 20,
  border: 'none',
  backgroundColor: 'var(--md-sys-color-primary)',
  color: 'var(--md-sys-color-on-primary)',
  fontSize: '0.875rem',
  fontWeight: 500,
  cursor: 'pointer',
};
const buttonDisabledStyle: CSSProperties = {
  ...buttonStyle,
  opacity: 0.6,
  cursor: 'not-allowed',
};
const errorBannerStyle: CSSProperties = {
  marginTop: 16,
  padding: '12px 16px',
  border: '1px solid var(--md-sys-color-error)',
  backgroundColor: 'var(--md-sys-color-error-container)',
  color: 'var(--md-sys-color-on-error-container)',
  borderRadius: 8,
  fontSize: '0.875rem',
};
const summaryStyle: CSSProperties = {
  marginTop: 16,
  padding: '16px 20px',
  border: '1px solid var(--md-sys-color-outline-variant)',
  borderRadius: 12,
  backgroundColor: 'var(--md-sys-color-surface)',
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
};
const summaryHeadingStyle: CSSProperties = {
  fontSize: '1rem',
  fontWeight: 500,
  color: 'var(--md-sys-color-on-surface)',
  margin: 0,
};
const countsRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 12,
  fontSize: '0.875rem',
  color: 'var(--md-sys-color-on-surface)',
};
const countPillStyle: CSSProperties = {
  padding: '4px 12px',
  borderRadius: 999,
  backgroundColor: 'var(--md-sys-color-surface-container-high)',
};
const detailsListStyle: CSSProperties = {
  listStyle: 'none',
  padding: 0,
  margin: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  maxHeight: 320,
  overflowY: 'auto',
  fontSize: '0.8125rem',
};
const detailRowStyle: CSSProperties = {
  display: 'flex',
  gap: 8,
  padding: '4px 8px',
  borderRadius: 6,
};
const createdBadgeStyle: CSSProperties = {
  padding: '0 8px',
  borderRadius: 999,
  backgroundColor: 'var(--md-sys-color-primary-container)',
  color: 'var(--md-sys-color-on-primary-container)',
  fontSize: '0.75rem',
  fontWeight: 500,
  whiteSpace: 'nowrap',
};
const updatedBadgeStyle: CSSProperties = {
  padding: '0 8px',
  borderRadius: 999,
  backgroundColor: 'var(--md-sys-color-tertiary-container)',
  color: 'var(--md-sys-color-on-tertiary-container)',
  fontSize: '0.75rem',
  fontWeight: 500,
  whiteSpace: 'nowrap',
};
const hintStyle: CSSProperties = {
  margin: 0,
  fontSize: '0.8125rem',
  color: 'var(--md-sys-color-on-surface-variant)',
};

const CONFIRM_MESSAGE =
  'This will insert seed category and prompt rows into the live database AND OVERWRITE existing rows whose name matches the seed definition. Any admin edits to those rows will be lost. Continue?';

export default function SeedInitForm() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SeedResult | null>(null);

  async function handleRun() {
    if (typeof window !== 'undefined' && !window.confirm(CONFIRM_MESSAGE)) {
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/admin/seed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const message =
          data && typeof data === 'object' && 'error' in data &&
          typeof (data as { error?: unknown }).error === 'string'
            ? (data as { error: string }).error
            : `Request failed with status ${res.status}`;
        throw new Error(message);
      }
      setResult(data as SeedResult);
    } catch (err: unknown) {
      console.error('[admin/init] seed failed', err);
      setError(err instanceof Error ? err.message : 'Unexpected error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div style={actionsRowStyle}>
        <button
          type="button"
          onClick={handleRun}
          disabled={submitting}
          style={submitting ? buttonDisabledStyle : buttonStyle}
        >
          {submitting ? 'Running…' : 'Run initialization'}
        </button>
        <p style={hintStyle}>
          Destructive: existing rows matched by name will be overwritten.
        </p>
      </div>

      {error ? <div style={errorBannerStyle}>{error}</div> : null}

      {result ? (
        <div style={summaryStyle}>
          <h3 style={summaryHeadingStyle}>Initialization result</h3>

          <div style={countsRowStyle}>
            <span style={countPillStyle}>
              Categories created: <strong>{result.categories.created}</strong>
            </span>
            <span style={countPillStyle}>
              Categories updated: <strong>{result.categories.updated}</strong>
            </span>
            <span style={countPillStyle}>
              Prompts created: <strong>{result.prompts.created}</strong>
            </span>
            <span style={countPillStyle}>
              Prompts updated: <strong>{result.prompts.updated}</strong>
            </span>
          </div>

          {result.categories.details.length > 0 ? (
            <div>
              <p
                style={{
                  margin: '0 0 6px',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                  color: 'var(--md-sys-color-on-surface)',
                }}
              >
                Categories
              </p>
              <ul style={detailsListStyle}>
                {result.categories.details.map((c) => (
                  <li key={`cat-${c.id}`} style={detailRowStyle}>
                    <span
                      style={
                        c.action === 'created'
                          ? createdBadgeStyle
                          : updatedBadgeStyle
                      }
                    >
                      {c.action}
                    </span>
                    <span>{c.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {result.prompts.details.length > 0 ? (
            <div>
              <p
                style={{
                  margin: '0 0 6px',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                  color: 'var(--md-sys-color-on-surface)',
                }}
              >
                Prompts
              </p>
              <ul style={detailsListStyle}>
                {result.prompts.details.map((p) => (
                  <li key={`prompt-${p.id}`} style={detailRowStyle}>
                    <span
                      style={
                        p.action === 'created'
                          ? createdBadgeStyle
                          : updatedBadgeStyle
                      }
                    >
                      {p.action}
                    </span>
                    <span style={{ flex: 1 }}>
                      {p.category} / {p.name}
                    </span>
                    <span
                      style={{
                        color: 'var(--md-sys-color-on-surface-variant)',
                        fontSize: '0.75rem',
                      }}
                    >
                      {p.output_parent_type
                        ? `${p.output_type} \u2190 ${p.output_parent_type}`
                        : p.output_type}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
