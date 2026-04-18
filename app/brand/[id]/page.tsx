// app/brand/[id]/page.tsx

import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  authorizeFromHeaders,
  buildServiceContext,
  hasAnyRole,
  WRITE_ROLES,
} from '@/lib/auth/requireAuth';
import { EditBrandButton } from '@/components/EditBrandButton';
import { CreateTargetAudienceButton } from '@/components/CreateTargetAudienceButton';
import { TargetAudienceActionButtons } from '@/components/TargetAudienceActionButtons';
import styles from './page.module.css';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList);
  if (!auth.authorized) {
    return { title: 'Brand | AI Creator' };
  }

  const ctx = buildServiceContext(auth);
  const { id } = await params;
  const brandId = parseInt(id);
  if (isNaN(brandId)) {
    return { title: 'Brand | AI Creator' };
  }

  const { prisma } = auth.config;
  const brand = await prisma.brand.findFirst({
    where: { id: brandId, orgId: ctx.orgId },
  });

  if (!brand) {
    return {
      title: 'Brand Not Found | AI Creator',
    };
  }

  return {
    title: `${brand.name} | AI Creator`,
  };
}

function truncateDescription(description: string | null, maxLength: number = 100): string {
  if (!description) return '';
  if (description.length <= maxLength) return description;
  return description.substring(0, maxLength) + '...';
}

export default async function BrandDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList);
  if (!auth.authorized) {
    if (auth.reason === 'no_session' || auth.reason === 'no_claims') {
      redirect('/api/v1/auth/login');
    }
    if (auth.reason === 'no_organization') {
      return <div>Organization ID not found</div>;
    }
    return <div>Forbidden</div>;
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
    include: {
      targetAudiences: {
        orderBy: { id: 'asc' },
      },
    },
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

  const hasUserAdminRole = hasAnyRole(auth.claims, WRITE_ROLES);

  return (
    <main className={styles["brand-detail"]}>
      <Link href="/" className={styles["brand-detail__back"]}>
        ← Back to Brands
      </Link>

      <div className={styles["brand-detail__header"]}>
        <h1 className={styles["brand-detail__title"]}>{brand.name}</h1>
        {hasUserAdminRole && <EditBrandButton brandId={brand.id} />}
      </div>

      <div className={styles["brand-detail__content"]}>
        <div className={`${styles["brand-detail__section"]} ${styles["brand-detail__section--description"]}`}>
          <h2 className={styles["brand-detail__section-title"]}>Description</h2>
          <p className={styles["brand-detail__description"]}>
            {brand.description || <span style={{ color: 'var(--bs-secondary-color)', fontStyle: 'italic' }}>No description provided</span>}
          </p>
        </div>

        <div className={`${styles["brand-detail__section"]} ${styles["brand-detail__section--target-audiences"]}`}>
          <div className={styles["brand-detail__subsection-header"]}>
            <h2 className={styles["brand-detail__section-title"]}>Target Audiences</h2>
            {hasUserAdminRole && <CreateTargetAudienceButton brandId={brand.id} />}
          </div>
          {brand.targetAudiences.length === 0 ? (
            <p className={styles["brand-detail__empty"]}>No target audiences defined for this brand</p>
          ) : (
            <div className={styles["brand-detail__table-wrapper"]}>
              <table className={styles["brand-detail__table"]}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Description</th>
                    {hasUserAdminRole && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {brand.targetAudiences.map((audience) => (
                    <tr key={audience.id}>
                      <td style={{ fontWeight: 500, color: 'var(--bs-emphasis-color)' }}>
                        {audience.name}
                      </td>
                      <td>
                        {truncateDescription(audience.description)}
                      </td>
                      {hasUserAdminRole && (
                        <td>
                          <TargetAudienceActionButtons
                            brandId={brand.id}
                            targetAudienceId={audience.id}
                            targetAudienceName={audience.name}
                          />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={styles["brand-detail__footer"]}>
          <p>Created: {new Date(brand.createdAt).toLocaleString()}</p>
          <p>Last updated: {new Date(brand.updatedAt).toLocaleString()}</p>
        </div>
      </div>
    </main>
  );
}

