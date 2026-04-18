// app/brand/[id]/edit/page.tsx

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  authorizeFromHeaders,
  buildServiceContext,
  WRITE_ROLES,
} from '@/lib/auth/requireAuth';
import BrandEditForm from './BrandEditForm';
import styles from './page.module.css';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList);
  if (!auth.authorized) {
    return { title: 'Edit Brand | AI Creator' };
  }

  const ctx = buildServiceContext(auth);
  const { id } = await params;
  const brandId = parseInt(id);
  if (isNaN(brandId)) {
    return { title: 'Edit Brand | AI Creator' };
  }

  const { prisma } = auth.config;
  const brand = await prisma.brand.findFirst({
    where: { id: brandId, orgId: ctx.orgId },
  });

  if (!brand) {
    return { title: 'Edit Brand | AI Creator' };
  }

  return { title: `Edit ${brand.name} | AI Creator` };
}

export default async function BrandEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList, { roles: WRITE_ROLES });

  if (!auth.authorized) {
    if (auth.reason === 'no_session' || auth.reason === 'no_claims') {
      redirect('/api/v1/auth/login');
    }
    redirect('/');
  }

  const { id } = await params;

  return (
    <main className={styles["brand-edit-page"]}>
      <h1 className={styles["brand-edit-page__title"]}>Edit Brand</h1>
      <BrandEditForm brandId={id} />
    </main>
  );
}
