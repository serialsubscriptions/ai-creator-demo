// app/brand/create/BrandCreateForm.tsx
'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrand } from '@/lib/api/brands';
import { useSubscriptionStatus } from '@/lib/usage/useSubscriptionStatus';
import styles from './BrandCreateForm.module.css';

export default function BrandCreateForm() {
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
      setError('Subscription is not active. Please activate your subscription to create brands.');
      return;
    }

    if (!name.trim()) {
      setError('Name is required.');
      return;
    }

    setSubmitting(true);
    try {
      await createBrand({
        name: name.trim(),
        description: description.trim() || undefined,
      });

      // On success, go back to home page
      router.push('/');
    } catch (err: unknown) {
      console.error('Error submitting brand:', err);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={styles["brand-create-form"]}>
      {error && (
        <div className={styles["brand-create-form__error"]}>
          {error}
        </div>
      )}

      <div className={styles["brand-create-form__field"]}>
        <label htmlFor="name" className={styles["brand-create-form__label"]}>
          Brand Name *
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={styles["brand-create-form__input"]}
          placeholder="Acme Widgets"
        />
      </div>

      <div className={styles["brand-create-form__field"]}>
        <label htmlFor="description" className={styles["brand-create-form__label"]}>
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={styles["brand-create-form__textarea"]}
          placeholder="Optional brand description..."
        />
      </div>

      <div className={styles["brand-create-form__actions"]}>
        <button
          type="submit"
          disabled={submitting || isSubscriptionActive === false}
          className={styles["brand-create-form__submit"]}
        >
          {submitting ? 'Saving…' : 'Create Brand'}
        </button>

        <button
          type="button"
          onClick={() => router.push('/')}
          className={styles["brand-create-form__cancel"]}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

