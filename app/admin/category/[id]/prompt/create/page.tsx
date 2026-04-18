import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import Link from 'next/link';

const mainStyle: CSSProperties = {
  padding: 24,
  maxWidth: 720,
  margin: '0 auto',
  fontFamily: 'var(--md-ref-typeface-plain)',
};
const rowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 24,
};
const headingStyle: CSSProperties = {
  fontSize: '1.5rem',
  fontWeight: 400,
  color: 'var(--md-sys-color-on-surface)',
  margin: 0,
};
const backLinkStyle: CSSProperties = {
  color: 'var(--md-sys-color-primary)',
  textDecoration: 'none',
  fontSize: '0.875rem',
  fontWeight: 500,
  padding: '10px 24px',
  border: '1px solid var(--md-sys-color-outline)',
  borderRadius: 20,
};
const cardWrapStyle: CSSProperties = {
  backgroundColor: 'var(--md-sys-color-surface-container-low)',
  borderRadius: 12,
  boxShadow: 'var(--md-sys-elevation-1)',
  padding: 24,
};
import { headers } from 'next/headers';
import { redirect, notFound } from 'next/navigation';
import {
  authorizeFromHeaders,
  buildServiceContext,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import { getCategoryById } from '@/services/category.service';
import { getDistinctOutputTypes } from '@/services/advisor-prompt.service';
import PromptCreateForm from './PromptCreateForm';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList, {
    roles: PLATFORM_ADMIN_ROLES,
  });
  if (!auth.authorized) return { title: 'Create Prompt | Admin | AI Creator' };

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (isNaN(id)) return { title: 'Create Prompt | Admin | AI Creator' };

  const ctx = buildServiceContext(auth);
  const category = await getCategoryById(auth.config.prisma, ctx, id);
  if (!category) return { title: 'Create Prompt | Admin | AI Creator' };
  return { title: `Create prompt – ${category.name} | Admin | AI Creator` };
}

export default async function AdminCategoryPromptCreatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList, {
    roles: PLATFORM_ADMIN_ROLES,
  });

  if (!auth.authorized) {
    if (auth.reason === 'no_session' || auth.reason === 'no_claims') {
      redirect('/api/v1/auth/login');
    }
    return (
      <main style={mainStyle}>
        <p style={{ color: 'var(--md-sys-color-error)', fontWeight: 500 }}>
          Forbidden. Platform admin access required.
        </p>
      </main>
    );
  }

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (isNaN(id)) {
    notFound();
  }

  const ctx = buildServiceContext(auth);
  const category = await getCategoryById(auth.config.prisma, ctx, id);
  if (!category) {
    notFound();
  }

  const availableOutputTypesForParent = await getDistinctOutputTypes(
    auth.config.prisma,
    ctx,
    null,
  );

  return (
    <main style={mainStyle}>
      <div style={rowStyle}>
        <h1 style={headingStyle}>Create prompt – {category.name}</h1>
        <Link href={`/admin/category/${category.id}`} style={backLinkStyle}>
          Back to category
        </Link>
      </div>
      <div style={cardWrapStyle}>
        <PromptCreateForm
          categoryId={category.id}
          categoryName={category.name}
          availableOutputTypesForParent={availableOutputTypesForParent}
        />
      </div>
    </main>
  );
}
