'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteObject } from '@/lib/api/objects';

interface DeleteObjectButtonProps {
  objectId: number;
  objectName: string;
}

export default function DeleteObjectButton({ objectId, objectName }: DeleteObjectButtonProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!confirm(`Are you sure you want to delete "${objectName}"?`)) {
      return;
    }
    setIsDeleting(true);
    setError(null);
    try {
      await deleteObject(objectId);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <md-outlined-button
        className="error"
        onClick={handleDelete}
        disabled={isDeleting}
      >
        {isDeleting ? 'Deleting...' : 'Delete'}
      </md-outlined-button>
      {error && (
        <span style={{ color: 'var(--md-sys-color-error)', fontSize: '0.75rem' }}>
          {error}
        </span>
      )}
    </span>
  );
}
