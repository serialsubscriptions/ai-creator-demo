'use client';

import { useState, useCallback } from 'react';
import { updateCategoryOrder } from '@/lib/api/categories';

const listWrapStyle: React.CSSProperties = { maxWidth: 560 };
const errorStyle: React.CSSProperties = {
  marginBottom: 16,
  padding: '8px 12px',
  border: '1px solid var(--md-sys-color-error)',
  backgroundColor: 'var(--md-sys-color-error-container)',
  color: 'var(--md-sys-color-on-error-container)',
  borderRadius: 8,
  fontSize: '0.875rem',
};
const savingStyle: React.CSSProperties = {
  marginBottom: 16,
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 12px',
  borderRadius: 8,
  backgroundColor: 'var(--md-sys-color-tertiary-container)',
  border: '1px solid var(--md-sys-color-outline-variant)',
};
const savingTextStyle: React.CSSProperties = {
  fontSize: '0.875rem',
  fontWeight: 500,
  color: 'var(--md-sys-color-on-tertiary-container)',
};
const emptyStyle: React.CSSProperties = {
  fontSize: '0.875rem',
  color: 'var(--md-sys-color-on-surface-variant)',
  padding: '16px 0',
};
const ulStyle: React.CSSProperties = {
  border: '1px solid var(--md-sys-color-outline)',
  borderRadius: 12,
  overflow: 'hidden',
  backgroundColor: 'var(--md-sys-color-surface-container-low)',
  boxShadow: 'var(--md-sys-elevation-1)',
  margin: 0,
  padding: 0,
  listStyle: 'none',
};
const liBaseStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  padding: '12px 16px',
  backgroundColor: 'var(--md-sys-color-surface)',
  cursor: 'grab',
  borderBottom: '1px solid var(--md-sys-color-outline-variant)',
  fontFamily: 'var(--md-ref-typeface-plain)',
};
const liLastStyle: React.CSSProperties = { borderBottom: 'none' };
const dragHandleStyle: React.CSSProperties = {
  color: 'var(--md-sys-color-on-surface-variant)',
  userSelect: 'none',
};
const nameStyle: React.CSSProperties = {
  flex: 1,
  fontWeight: 500,
  color: 'var(--md-sys-color-on-surface)',
};
const statusColor = (status: string) => {
  if (status === 'active') return 'var(--md-sys-color-primary)';
  if (status === 'archive') return 'var(--md-sys-color-on-surface-variant)';
  return 'var(--md-sys-color-tertiary)';
};

export type SortableCategory = {
  id: number;
  name: string;
  status: string;
};

type Props = {
  categories: SortableCategory[];
};

export default function CategorySortList({ categories: initialCategories }: Props) {
  const [items, setItems] = useState<SortableCategory[]>(initialCategories);
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const persistOrder = useCallback(async (orderedItems: SortableCategory[]) => {
    const order = orderedItems.map((c) => c.id);
    setError(null);
    setSaving(true);
    try {
      await updateCategoryOrder(order);
    } catch (err) {
      console.error('Error saving order:', err);
      setError(err instanceof Error ? err.message : 'Failed to save order');
    } finally {
      setSaving(false);
    }
  }, []);

  const handleDragStart = (e: React.DragEvent, id: number) => {
    setDraggedId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(id));
    e.dataTransfer.setData('application/json', JSON.stringify({ id }));
  };

  const handleDragEnd = () => {
    setDraggedId(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    setDraggedId(null);
    const idStr = e.dataTransfer.getData('text/plain');
    const id = idStr ? parseInt(idStr, 10) : null;
    if (id == null || isNaN(id)) return;

    const fromIndex = items.findIndex((c) => c.id === id);
    if (fromIndex === -1 || fromIndex === dropIndex) return;

    const newOrder = [...items];
    const [removed] = newOrder.splice(fromIndex, 1);
    newOrder.splice(dropIndex, 0, removed);
    setItems(newOrder);
    persistOrder(newOrder);
  };

  if (items.length === 0) {
    return <p style={emptyStyle}>No categories to sort.</p>;
  }

  return (
    <div style={listWrapStyle}>
      {error && <div style={errorStyle} role="alert">{error}</div>}
      {saving && (
        <div style={savingStyle} role="status" aria-live="polite">
          <span
            style={{
              display: 'inline-block',
              width: 16,
              height: 16,
              borderRadius: '50%',
              border: '2px solid var(--md-sys-color-outline-variant)',
              borderTopColor: 'var(--md-sys-color-on-tertiary-container)',
              animation: 'spin 0.8s linear infinite',
            }}
            aria-hidden
          />
          <span style={savingTextStyle}>Saving order…</span>
        </div>
      )}
      <ul style={ulStyle}>
        {items.map((category, index) => (
          <li
            key={category.id}
            draggable
            onDragStart={(e) => handleDragStart(e, category.id)}
            onDragEnd={handleDragEnd}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, index)}
            style={{
              ...liBaseStyle,
              ...(index === items.length - 1 ? liLastStyle : {}),
              opacity: draggedId === category.id ? 0.5 : 1,
              cursor: draggedId === category.id ? 'grabbing' : 'grab',
            }}
          >
            <span style={dragHandleStyle} aria-hidden>⋮⋮</span>
            <span style={nameStyle}>{category.name}</span>
            <span style={{ fontSize: '0.875rem', color: statusColor(category.status) }}>
              {category.status}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
