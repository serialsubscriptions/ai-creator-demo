'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { deleteObject } from '@/lib/api/objects';

const barBase: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'stretch',
  width: 'calc(100% + 32px)',
  marginTop: 'auto',
  marginLeft: -16,
  marginRight: -16,
  marginBottom: -16,
  boxSizing: 'border-box',
  paddingTop: 0,
  paddingBottom: 0,
  paddingLeft: 0,
  paddingRight: 0,
  borderTop: '1px solid var(--md-sys-color-outline-variant)',
  minHeight: 40,
  backgroundColor: 'var(--md-sys-color-secondary-container)',
  color: 'var(--md-sys-color-on-secondary-container)',
  borderBottomLeftRadius: 12,
  borderBottomRightRadius: 12,
  fontFamily: 'var(--md-ref-typeface-plain)',
  fontSize: '0.875rem',
  fontWeight: 500,
};

const segmentBase: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textDecoration: 'none',
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  color: 'var(--md-sys-color-on-secondary-container)',
  fontFamily: 'var(--md-ref-typeface-plain)',
  fontSize: '0.875rem',
  fontWeight: 500,
  minHeight: 40,
  padding: '12px 16px',
  minWidth: 0,
};

interface ObjectCardActionsProps {
  objectId: number;
  objectName: string;
}

export default function ObjectCardActions({ objectId, objectName }: ObjectCardActionsProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [hovered, setHovered] = useState(false);

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(`Are you sure you want to delete "${objectName}"?`)) return;
    setIsDeleting(true);
    try {
      await deleteObject(objectId);
      router.refresh();
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div
      style={barBase}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <Link
        href={`/object/${objectId}/edit`}
        style={{
          ...segmentBase,
          flex: '1 1 0%',
        }}
      >
        Edit
      </Link>
      <div
        style={{
          flex: hovered ? '1 1 0%' : '0 0 0',
          minWidth: hovered ? 0 : 0,
          width: hovered ? 'auto' : 0,
          overflow: 'hidden',
          transition: 'flex 0.2s ease',
          borderLeft: hovered ? '1px solid var(--md-sys-color-outline-variant)' : 'none',
          display: 'flex',
          alignItems: 'stretch',
        }}
      >
        <button
          type="button"
          onClick={handleDelete}
          disabled={isDeleting}
          style={{
            ...segmentBase,
            width: '100%',
            backgroundColor: 'var(--md-sys-color-error)',
            color: 'var(--md-sys-color-on-error)',
          }}
        >
          {isDeleting ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </div>
  );
}
