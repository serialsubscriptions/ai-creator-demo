// app/brand/[id]/target/create/TargetCreateForm.tsx
'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createTargetAudience } from '@/lib/api/targetAudiences';
import { useSubscriptionStatus } from '@/lib/usage/useSubscriptionStatus';
import styles from './TargetCreateForm.module.css';

interface TargetCreateFormProps {
  brandId: number;
}

export default function TargetCreateForm({ brandId }: TargetCreateFormProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSubscriptionActive = useSubscriptionStatus();

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (isSubscriptionActive === false) {
      setError('Subscription is not active. Please activate your subscription to create target audiences.');
      return;
    }

    if (!name.trim()) {
      setError('Name is required.');
      return;
    }

    setSubmitting(true);
    try {
      await createTargetAudience({
        brandId: brandId,
        name: name.trim(),
        description: description.trim() || undefined,
      });

      // On success, go back to brand detail page
      router.push(`/brand/${brandId}`);
    } catch (err: unknown) {
      console.error('Error submitting target audience:', err);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={styles["target-create-form"]}>
      {error && (
        <div className={styles["target-create-form__error"]}>
          {error}
        </div>
      )}

      <div className={styles["target-create-form__field"]}>
        <label htmlFor="name" className={styles["target-create-form__label"]}>
          Target Audience Name *
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={styles["target-create-form__input"]}
          placeholder="e.g., Young Professionals, Parents with Teens"
        />
      </div>

      <div className={styles["target-create-form__field"]}>
        <label htmlFor="description" className={styles["target-create-form__label"]}>
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={styles["target-create-form__textarea"]}
          placeholder="Optional description of this target audience..."
        />
      </div>

      <div className={styles["target-create-form__actions"]}>
        <button
          type="submit"
          disabled={submitting || isSubscriptionActive === false}
          className={styles["target-create-form__submit"]}
        >
          {submitting ? 'Creating…' : 'Create Target Audience'}
        </button>

        <button
          type="button"
          onClick={() => router.push(`/brand/${brandId}`)}
          className={styles["target-create-form__cancel"]}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

