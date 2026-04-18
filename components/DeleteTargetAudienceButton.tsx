'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteTargetAudience } from '@/lib/api/targetAudiences';
import { useSubscriptionStatus } from '@/lib/usage/useSubscriptionStatus';
import styles from './DeleteTargetAudienceButton.module.css';

interface DeleteTargetAudienceButtonProps {
  targetAudienceId: number;
  targetAudienceName: string;
}

export default function DeleteTargetAudienceButton({
  targetAudienceId,
  targetAudienceName,
}: DeleteTargetAudienceButtonProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSubscriptionActive = useSubscriptionStatus();

  async function handleDelete() {
    if (isSubscriptionActive === false) {
      setError('Subscription is not active. Please activate your subscription to delete target audiences.');
      return;
    }

    if (!confirm(`Are you sure you want to delete "${targetAudienceName}"?`)) {
      return;
    }

    setIsDeleting(true);
    setError(null);

    try {
      await deleteTargetAudience(targetAudienceId);

      // Refresh the page to show updated list
      router.refresh();
    } catch (err: unknown) {
      console.error('Error deleting target audience:', err);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className={styles["delete-target-audience-button"]}>
      <button
        onClick={handleDelete}
        disabled={isDeleting || isSubscriptionActive === false}
        className={styles["delete-target-audience-button__button"]}
      >
        {isDeleting ? 'Deleting...' : 'Delete'}
      </button>
      {error && (
        <div className={styles["delete-target-audience-button__error"]}>{error}</div>
      )}
    </div>
  );
}

