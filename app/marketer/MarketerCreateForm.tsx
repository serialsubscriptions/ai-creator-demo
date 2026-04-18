// app/marketer/MarketerCreateForm.tsx
'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrand } from '@/lib/api/brands';
import { useSubscriptionStatus } from '@/lib/usage/useSubscriptionStatus';

export default function MarketerCreateForm() {
  const router = useRouter();
  const [name, setName] = useState('');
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
      setError('Brand name is required.');
      return;
    }

    setSubmitting(true);
    try {
      const brand = await createBrand({
        name: name.trim(),
      });
      
      // Redirect to /marketer/[id] with the created brand's id
      router.push(`/marketer/${brand.id}`);
    } catch (err: unknown) {
      console.error('Error submitting brand:', err);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor="name" className="text-sm font-medium">
          Brand Name *
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="border rounded px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          placeholder="Enter brand name"
          disabled={submitting}
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={submitting || !name.trim() || isSubscriptionActive === false}
          className="rounded px-4 py-2 text-sm font-medium bg-blue-600 text-white disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {submitting ? 'Creating…' : 'Create Brand'}
        </button>
      </div>
    </form>
  );
}

