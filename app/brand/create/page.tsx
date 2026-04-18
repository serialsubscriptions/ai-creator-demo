// app/brand/create/page.tsx

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { authorizeFromHeaders, WRITE_ROLES } from '@/lib/auth/requireAuth';
import BrandCreateForm from './BrandCreateForm';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Create Brand | AI Creator',
};

export default async function BrandCreatePage() {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList, { roles: WRITE_ROLES });

  if (!auth.authorized) {
    if (auth.reason === 'no_session' || auth.reason === 'no_claims') {
      redirect('/api/v1/auth/login');
    }
    redirect('/');
  }

  return (
    <main className={styles["brand-create-page"]}>
      <h1 className={styles["brand-create-page__title"]}>Create Brand</h1>
      <BrandCreateForm />
    </main>
  );
}
