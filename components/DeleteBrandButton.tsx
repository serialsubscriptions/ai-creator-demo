'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteBrand } from '@/lib/api/brands';
import { useSubscriptionStatus } from '@/lib/usage/useSubscriptionStatus';
import styles from './DeleteBrandButton.module.css';

interface DeleteBrandButtonProps {
  brandId: number;
  brandName: string;
}

export default function DeleteBrandButton({ brandId, brandName }: DeleteBrandButtonProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSubscriptionActive = useSubscriptionStatus();

  async function handleDelete() {
    if (isSubscriptionActive === false) {
      setError('Subscription is not active. Please activate your subscription to delete brands.');
      return;
    }

    if (!confirm(`Are you sure you want to delete "${brandName}"?`)) {
      return;
    }

    setIsDeleting(true);
    setError(null);

    try {
      await deleteBrand(brandId);

      // Refresh the page to show updated list
      router.refresh();
    } catch (err: unknown) {
      console.error('Error deleting brand:', err);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className={styles["delete-brand-button"]}>
      <button
        onClick={handleDelete}
        disabled={isDeleting || isSubscriptionActive === false}
        className={styles["delete-brand-button__button"]}
      >
        {isDeleting ? 'Deleting...' : 'Delete'}
      </button>
      {error && (
        <div className={styles["delete-brand-button__error"]}>{error}</div>
      )}
    </div>
  );
}

