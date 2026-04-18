'use client';

import { useRef, useState, useEffect, useCallback } from 'react';

// ---------------------------------------------------------------------------
// Data model
// ---------------------------------------------------------------------------

export type AssetFieldRow = {
  key: string;
  type: 'text' | 'list';
  textValue: string;
  listValues: string[];
};

// ---------------------------------------------------------------------------
// JSON <-> rows conversion
// ---------------------------------------------------------------------------

export function jsonToRows(json: string): AssetFieldRow[] {
  const trimmed = json.trim();
  if (!trimmed) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return [];
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return [];

  const rows: AssetFieldRow[] = [];
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      rows.push({
        key,
        type: 'list',
        textValue: '',
        listValues: value.map((v) => (typeof v === 'string' ? v : String(v ?? ''))),
      });
    } else {
      rows.push({
        key,
        type: 'text',
        textValue: typeof value === 'string' ? value : String(value ?? ''),
        listValues: [],
      });
    }
  }

  const nameIdx = rows.findIndex((r) => r.key === 'Name');
  if (nameIdx > 0) {
    const [nameRow] = rows.splice(nameIdx, 1);
    rows.unshift(nameRow);
  }

  return rows;
}

export function validateAssetFieldsJson(json: string): string | null {
  const trimmed = json.trim();
  if (!trimmed) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return err instanceof Error ? err.message : 'Invalid JSON';
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return 'Asset fields must be a JSON object (not an array or primitive).';
  }
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof value === 'string') continue;
    if (Array.isArray(value)) {
      if (!value.every((v) => typeof v === 'string')) {
        return `Field "${key}": list items must all be strings.`;
      }
      continue;
    }
    return `Field "${key}": value must be a string or an array of strings.`;
  }
  return null;
}

export function rowsToJson(rows: AssetFieldRow[]): string {
  const obj: Record<string, string | string[]> = {};
  for (const row of rows) {
    const k = row.key.trim();
    if (!k) continue;
    if (row.type === 'list') {
      obj[k] = row.listValues.filter((v) => v.trim());
    } else {
      obj[k] = row.textValue;
    }
  }
  if (Object.keys(obj).length === 0) return '';
  return JSON.stringify(obj, null, 2);
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const inputBase: React.CSSProperties = {
  padding: '10px 16px',
  border: '1px solid var(--md-sys-color-outline)',
  borderRadius: 4,
  fontSize: '0.875rem',
  fontFamily: 'var(--md-ref-typeface-plain)',
  backgroundColor: 'var(--md-sys-color-surface)',
  color: 'var(--md-sys-color-on-surface)',
  boxSizing: 'border-box',
};

const rowContainer: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '200px 1fr auto',
  gap: 8,
  alignItems: 'start',
  padding: '8px 0',
  borderBottom: '1px solid var(--md-sys-color-outline-variant)',
};

const iconButton: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  borderRadius: 4,
  color: 'var(--md-sys-color-on-surface-variant)',
  fontSize: '1.1rem',
  lineHeight: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: 28,
  minHeight: 28,
};

const listItemRow: React.CSSProperties = {
  display: 'flex',
  gap: 4,
  alignItems: 'center',
};

const dropdownMenu: React.CSSProperties = {
  position: 'absolute',
  top: '100%',
  right: 0,
  marginTop: 2,
  backgroundColor: 'var(--md-sys-color-surface-container-high)',
  borderRadius: 8,
  boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
  minWidth: 130,
  padding: '4px 0',
  zIndex: 10,
};

const dropdownItem: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  width: '100%',
  padding: '8px 12px',
  border: 'none',
  background: 'none',
  fontSize: '0.8125rem',
  fontFamily: 'var(--md-ref-typeface-plain)',
  color: 'var(--md-sys-color-on-surface)',
  cursor: 'pointer',
  textAlign: 'left',
};

// ---------------------------------------------------------------------------
// Auto-expanding textarea
// ---------------------------------------------------------------------------

function AutoTextarea({
  value,
  onChange,
  placeholder,
  readOnly,
  style,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const resize = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, []);

  useEffect(() => {
    resize();
  }, [value, resize]);

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onInput={resize}
      placeholder={placeholder}
      readOnly={readOnly}
      rows={1}
      style={{
        ...inputBase,
        resize: 'none',
        overflow: 'hidden',
        width: '100%',
        ...style,
      }}
      spellCheck={false}
    />
  );
}

// ---------------------------------------------------------------------------
// List value editor
// ---------------------------------------------------------------------------

function ListValueEditor({
  values,
  onChange,
}: {
  values: string[];
  onChange: (v: string[]) => void;
}) {
  const display = [...values, ''];

  function handleChange(idx: number, newVal: string) {
    const next = [...values];
    if (idx === values.length) {
      if (newVal) next.push(newVal);
    } else {
      next[idx] = newVal;
    }
    onChange(next);
  }

  function handleBlur(idx: number) {
    if (idx < values.length && !values[idx].trim()) {
      const next = values.filter((_, i) => i !== idx);
      onChange(next);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: '100%' }}>
      {display.map((item, idx) => (
        <div key={idx} style={listItemRow}>
          <input
            type="text"
            value={item}
            onChange={(e) => handleChange(idx, e.target.value)}
            onBlur={() => handleBlur(idx)}
            placeholder={idx === values.length ? 'Add item…' : ''}
            style={{ ...inputBase, width: '100%', flex: 1 }}
          />
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Single field row
// ---------------------------------------------------------------------------

function FieldRow({
  row,
  isNameRow,
  onChangeKey,
  onChangeTextValue,
  onChangeListValues,
  onSetType,
  onRemove,
}: {
  row: AssetFieldRow;
  isNameRow: boolean;
  onChangeKey: (k: string) => void;
  onChangeTextValue: (v: string) => void;
  onChangeListValues: (v: string[]) => void;
  onSetType: (t: 'text' | 'list') => void;
  onRemove: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [menuOpen]);

  return (
    <div style={rowContainer}>
      <input
        type="text"
        value={row.key}
        onChange={(e) => onChangeKey(e.target.value)}
        readOnly={isNameRow}
        placeholder="Field name"
        style={{
          ...inputBase,
          width: '100%',
          ...(isNameRow
            ? {
                color: 'var(--md-sys-color-on-surface-variant)',
                backgroundColor: 'var(--md-sys-color-surface-container)',
              }
            : {}),
        }}
      />

      <div style={{ width: '100%' }}>
        {row.type === 'text' ? (
          <AutoTextarea
            value={row.textValue}
            onChange={onChangeTextValue}
            placeholder="Value or description…"
          />
        ) : (
          <ListValueEditor values={row.listValues} onChange={onChangeListValues} />
        )}
      </div>

      <div style={{ position: 'relative', paddingTop: 4 }} ref={menuRef}>
        {!isNameRow && (
          <>
            <button
              type="button"
              onClick={() => setMenuOpen((p) => !p)}
              aria-label="Field options"
              aria-expanded={menuOpen}
              style={iconButton}
            >
              ⋮
            </button>
            {menuOpen && (
              <div style={dropdownMenu}>
                <button
                  type="button"
                  style={{
                    ...dropdownItem,
                    fontWeight: row.type === 'text' ? 600 : 400,
                  }}
                  onClick={() => { onSetType('text'); setMenuOpen(false); }}
                >
                  Text
                </button>
                <button
                  type="button"
                  style={{
                    ...dropdownItem,
                    fontWeight: row.type === 'list' ? 600 : 400,
                  }}
                  onClick={() => { onSetType('list'); setMenuOpen(false); }}
                >
                  List
                </button>
                <div style={{ borderTop: '1px solid var(--md-sys-color-outline-variant)', margin: '4px 0' }} />
                <button
                  type="button"
                  style={{ ...dropdownItem, color: 'var(--md-sys-color-error)' }}
                  onClick={() => { onRemove(); setMenuOpen(false); }}
                >
                  Remove
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main editor component
// ---------------------------------------------------------------------------

type Props = {
  value: AssetFieldRow[];
  onChange: (rows: AssetFieldRow[]) => void;
};

export default function AssetFieldsEditor({ value, onChange }: Props) {
  function updateRow(idx: number, patch: Partial<AssetFieldRow>) {
    const next = value.map((r, i) => (i === idx ? { ...r, ...patch } : r));
    onChange(next);
  }

  function removeRow(idx: number) {
    onChange(value.filter((_, i) => i !== idx));
  }

  function setRowType(idx: number, newType: 'text' | 'list') {
    const row = value[idx];
    if (row.type === newType) return;
    const next = [...value];
    if (newType === 'list') {
      const items = row.textValue.trim()
        ? row.textValue.split('\n').map((s) => s.trim()).filter(Boolean)
        : [];
      next[idx] = { ...row, type: 'list', listValues: items };
    } else {
      const text = row.listValues.filter((v) => v.trim()).join('\n');
      next[idx] = { ...row, type: 'text', textValue: text };
    }
    onChange(next);
  }

  function addRow() {
    onChange([...value, { key: '', type: 'text', textValue: '', listValues: [] }]);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '200px 1fr auto',
          gap: 8,
          paddingBottom: 4,
        }}
      >
        <span
          style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            color: 'var(--md-sys-color-on-surface-variant)',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}
        >
          Field
        </span>
        <span
          style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            color: 'var(--md-sys-color-on-surface-variant)',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}
        >
          Value
        </span>
        <span style={{ minWidth: 28 }} />
      </div>

      {value.map((row, idx) => (
        <FieldRow
          key={idx}
          row={row}
          isNameRow={row.key === 'Name' && idx === 0}
          onChangeKey={(k) => updateRow(idx, { key: k })}
          onChangeTextValue={(v) => updateRow(idx, { textValue: v })}
          onChangeListValues={(v) => updateRow(idx, { listValues: v })}
          onSetType={(t) => setRowType(idx, t)}
          onRemove={() => removeRow(idx)}
        />
      ))}

      <button
        type="button"
        onClick={addRow}
        style={{
          marginTop: 8,
          alignSelf: 'flex-start',
          background: 'none',
          border: '1px dashed var(--md-sys-color-outline)',
          borderRadius: 4,
          padding: '6px 16px',
          fontSize: '0.875rem',
          color: 'var(--md-sys-color-primary)',
          cursor: 'pointer',
          fontFamily: 'var(--md-ref-typeface-plain)',
        }}
      >
        + Add field
      </button>
    </div>
  );
}
