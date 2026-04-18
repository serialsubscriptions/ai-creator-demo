import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { headers } from 'next/headers';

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
const mutedTextStyle: CSSProperties = {
  fontSize: '0.875rem',
  color: 'var(--md-sys-color-on-surface-variant)',
  marginBottom: 16,
};
import { redirect } from 'next/navigation';
import {
  authorizeFromHeaders,
  buildServiceContext,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import { listCategories } from '@/services/category.service';
import CategorySortList from './CategorySortList';

export const metadata: Metadata = {
  title: 'Sort Categories | Admin | AI Creator',
};

export default async function AdminCategorySortPage() {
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

  const ctx = buildServiceContext(auth);
  const categories = await listCategories(auth.config.prisma, ctx);

  return (
    <main style={mainStyle}>
      <div style={rowStyle}>
        <h1 style={headingStyle}>Sort Categories</h1>
        <Link href="/admin" style={backLinkStyle}>Back to categories</Link>
      </div>
      <p style={mutedTextStyle}>
        Drag items to reorder. Order is saved automatically.
      </p>
      <CategorySortList
        categories={categories.map((c) => ({
          id: c.id,
          name: c.name,
          status: c.status,
        }))}
      />
    </main>
  );
}
