'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { updateCategory, type CategoryStatus } from '@/lib/api/categories';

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
const actionsStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 };

const STATUS_OPTIONS: { value: CategoryStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'archive', label: 'Archive' },
];

type Props = {
  categoryId: number;
  initialName: string;
  initialStatus: CategoryStatus;
};

export default function CategoryEditForm({ categoryId, initialName, initialStatus }: Props) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [status, setStatus] = useState<CategoryStatus>(initialStatus);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Name is required.');
      return;
    }

    setSubmitting(true);
    try {
      await updateCategory(categoryId, {
        name: name.trim(),
        status,
      });
      router.push('/admin');
    } catch (err: unknown) {
      console.error('Error updating category:', err);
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
          placeholder="Category name"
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
        <md-filled-button type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : 'Save'}
        </md-filled-button>
        <md-text-button type="button" onClick={() => router.push('/admin')}>
          Cancel
        </md-text-button>
      </div>
    </form>
  );
}
