// app/brand/[id]/edit/BrandEditForm.tsx
'use client';

import { FormEvent, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getBrand, updateBrand } from '@/lib/api/brands';
import { useSubscriptionStatus } from '@/lib/usage/useSubscriptionStatus';
import styles from './BrandEditForm.module.css';

interface BrandEditFormProps {
  brandId: string;
}

export default function BrandEditForm({ brandId }: BrandEditFormProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isSubscriptionActive = useSubscriptionStatus();

  useEffect(() => {
    async function fetchBrand() {
      try {
        const brand = await getBrand(brandId);
        setName(brand.name || '');
        setDescription(brand.description || '');
      } catch (err: unknown) {
        console.error('Error fetching brand:', err);
        setError(err instanceof Error ? err.message : 'An unexpected error occurred while loading the brand.');
      } finally {
        setLoading(false);
      }
    }

    fetchBrand();
  }, [brandId]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (isSubscriptionActive === false) {
      setError('Subscription is not active. Please activate your subscription to edit brands.');
      return;
    }

    if (!name.trim()) {
      setError('Name is required.');
      return;
    }

    setSubmitting(true);
    try {
      await updateBrand(brandId, {
        name: name.trim(),
        description: description.trim() || undefined,
      });

      // On success, redirect to home page
      router.push('/');
    } catch (err: unknown) {
      console.error('Error updating brand:', err);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="text-sm text-gray-600">Loading brand...</div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={styles["brand-edit-form"]}>
      {error && (
        <div className={styles["brand-edit-form__error"]}>
          {error}
        </div>
      )}

      <div className={styles["brand-edit-form__field"]}>
        <label htmlFor="name" className={styles["brand-edit-form__label"]}>
          Brand Name *
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={styles["brand-edit-form__input"]}
          placeholder="Acme Widgets"
        />
      </div>

      <div className={styles["brand-edit-form__field"]}>
        <label htmlFor="description" className={styles["brand-edit-form__label"]}>
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={styles["brand-edit-form__textarea"]}
          placeholder="Optional brand description..."
        />
      </div>

      <div className={styles["brand-edit-form__actions"]}>
        <button
          type="submit"
          disabled={submitting || isSubscriptionActive === false}
          className={styles["brand-edit-form__submit"]}
        >
          {submitting ? 'Saving…' : 'Save Changes'}
        </button>

        <button
          type="button"
          onClick={() => router.push('/')}
          className={styles["brand-edit-form__cancel"]}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

