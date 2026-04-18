// app/marketer/page.tsx
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { authorizeFromHeaders, WRITE_ROLES } from '@/lib/auth/requireAuth';
import MarketerCreateForm from './MarketerCreateForm';

export const metadata: Metadata = {
  title: 'Start Chat | AI Creator',
};

export default async function MarketerCreatePage() {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList, { roles: WRITE_ROLES });

  if (!auth.authorized) {
    redirect('/');
  }

  return (
    <main className="p-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-semibold mb-4">Create Brand</h1>
      <p className="text-gray-600 mb-6">
        Enter a brand name to start a guided chat session.
      </p>
      <MarketerCreateForm />
    </main>
  );
}
