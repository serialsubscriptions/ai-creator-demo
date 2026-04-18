// app/brand/[id]/target/[targetId]/edit/page.tsx

import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  authorizeFromHeaders,
  buildServiceContext,
  WRITE_ROLES,
} from '@/lib/auth/requireAuth';
import TargetEditForm from './TargetEditForm';
import styles from './page.module.css';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; targetId: string }>;
}): Promise<Metadata> {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList);
  if (!auth.authorized) {
    return { title: 'Edit Target Audience | AI Creator' };
  }

  const ctx = buildServiceContext(auth);
  const { id } = await params;
  const brandId = parseInt(id);
  if (isNaN(brandId)) {
    return { title: 'Edit Target Audience | AI Creator' };
  }

  const { prisma } = auth.config;
  const brand = await prisma.brand.findFirst({
    where: { id: brandId, orgId: ctx.orgId },
  });

  if (!brand) {
    return { title: 'Edit Target Audience | AI Creator' };
  }

  return { title: `Edit Target Audience | ${brand.name} | AI Creator` };
}

export default async function TargetEditPage({
  params,
}: {
  params: Promise<{ id: string; targetId: string }>;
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
  const { id, targetId } = await params;
  const brandId = parseInt(id);
  const targetAudienceId = parseInt(targetId);

  if (isNaN(brandId) || isNaN(targetAudienceId)) {
    return <div>Invalid brand ID or target audience ID</div>;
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

  const targetAudience = await prisma.targetAudience.findFirst({
    where: { id: targetAudienceId, orgId: ctx.orgId },
  });

  if (!targetAudience) {
    return (
      <main className="p-6">
        <div className="text-red-600">Target audience not found</div>
        <Link href={`/brand/${brandId}`} className="text-blue-600 hover:underline mt-4 inline-block">
          ← Back to {brand.name}
        </Link>
      </main>
    );
  }

  return (
    <main className={styles["target-edit-page"]}>
      <Link href={`/brand/${brandId}`} className={styles["target-edit-page__back"]}>
        ← Back to {brand.name}
      </Link>
      <h1 className={styles["target-edit-page__title"]}>Edit Target Audience</h1>
      <TargetEditForm targetAudienceId={targetId} brandId={brandId} />
    </main>
  );
}
