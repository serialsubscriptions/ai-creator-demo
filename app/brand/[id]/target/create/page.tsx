// app/brand/[id]/target/create/page.tsx

import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  authorizeFromHeaders,
  buildServiceContext,
  WRITE_ROLES,
} from '@/lib/auth/requireAuth';
import TargetCreateForm from './TargetCreateForm';
import styles from './page.module.css';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList);
  if (!auth.authorized) {
    return { title: 'Create Target Audience | AI Creator' };
  }

  const ctx = buildServiceContext(auth);
  const { id } = await params;
  const brandId = parseInt(id);
  if (isNaN(brandId)) {
    return { title: 'Create Target Audience | AI Creator' };
  }

  const { prisma } = auth.config;
  const brand = await prisma.brand.findFirst({
    where: { id: brandId, orgId: ctx.orgId },
  });

  if (!brand) {
    return { title: 'Create Target Audience | AI Creator' };
  }

  return { title: `Create Target Audience | ${brand.name} | AI Creator` };
}

export default async function TargetCreatePage({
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
    if (auth.reason === 'no_organization') {
      return <div>Organization ID not found</div>;
    }
    redirect('/');
  }

  const ctx = buildServiceContext(auth);
  const { id } = await params;
  const brandId = parseInt(id);
  if (isNaN(brandId)) {
    return <div>Invalid brand ID</div>;
  }

  const { prisma } = auth.config;
  const brand = await prisma.brand.findFirst({
    where: { id: brandId, orgId: ctx.orgId },
  });

  if (!brand) {
    return (
      <main className="p-6">
        <div className="text-red-600">Brand not found</div>
        <Link href="/" className="text-blue-600 hover:underline mt-4 inline-block">
          ← Back to Brands
        </Link>
      </main>
    );
  }

  return (
    <main className={styles["target-create-page"]}>
      <Link href={`/brand/${brandId}`} className={styles["target-create-page__back"]}>
        ← Back to {brand.name}
      </Link>
      <h1 className={styles["target-create-page__title"]}>Create Target Audience</h1>
      <p className={styles["target-create-page__intro"]}>
        Add a new target audience for <strong>{brand.name}</strong>
      </p>
      <TargetCreateForm brandId={brandId} />
    </main>
  );
}
