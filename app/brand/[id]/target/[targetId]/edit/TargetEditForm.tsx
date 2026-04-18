// app/brand/[id]/target/[targetId]/edit/TargetEditForm.tsx
'use client';

import { FormEvent, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getTargetAudience, updateTargetAudience } from '@/lib/api/targetAudiences';
import { useSubscriptionStatus } from '@/lib/usage/useSubscriptionStatus';
import styles from './TargetEditForm.module.css';

interface TargetEditFormProps {
  targetAudienceId: string;
  brandId: number;
}

export default function TargetEditForm({ targetAudienceId, brandId }: TargetEditFormProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isSubscriptionActive = useSubscriptionStatus();

  useEffect(() => {
    async function fetchTargetAudience() {
      try {
        const targetAudience = await getTargetAudience(targetAudienceId);
        setName(targetAudience.name || '');
        setDescription(targetAudience.description || '');
      } catch (err: unknown) {
        console.error('Error fetching target audience:', err);
        setError(err instanceof Error ? err.message : 'An unexpected error occurred while loading the target audience.');
      } finally {
        setLoading(false);
      }
    }

    fetchTargetAudience();
  }, [targetAudienceId]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (isSubscriptionActive === false) {
      setError('Subscription is not active. Please activate your subscription to edit target audiences.');
      return;
    }

    if (!name.trim()) {
      setError('Name is required.');
      return;
    }

    setSubmitting(true);
    try {
      await updateTargetAudience(targetAudienceId, {
        name: name.trim(),
        description: description.trim() || null,
      });

      // On success, redirect to brand detail page
      router.push(`/brand/${brandId}`);
    } catch (err: unknown) {
      console.error('Error updating target audience:', err);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="text-sm text-gray-600">Loading target audience...</div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={styles["target-edit-form"]}>
      {error && (
        <div className={styles["target-edit-form__error"]}>
          {error}
        </div>
      )}

      <div className={styles["target-edit-form__field"]}>
        <label htmlFor="name" className={styles["target-edit-form__label"]}>
          Target Audience Name *
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={styles["target-edit-form__input"]}
          placeholder="e.g., Young Professionals, Parents with Teens"
        />
      </div>

      <div className={styles["target-edit-form__field"]}>
        <label htmlFor="description" className={styles["target-edit-form__label"]}>
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={styles["target-edit-form__textarea"]}
          placeholder="Optional description of this target audience..."
        />
      </div>

      <div className={styles["target-edit-form__actions"]}>
        <button
          type="submit"
          disabled={submitting || isSubscriptionActive === false}
          className={styles["target-edit-form__submit"]}
        >
          {submitting ? 'Saving…' : 'Save Changes'}
        </button>

        <button
          type="button"
          onClick={() => router.push(`/brand/${brandId}`)}
          className={styles["target-edit-form__cancel"]}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

