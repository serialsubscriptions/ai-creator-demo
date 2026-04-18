import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  authorizeFromHeaders,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import CategoryCreateForm from './CategoryCreateForm';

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

export const metadata: Metadata = {
  title: 'Create Category | Admin | AI Creator',
};

export default async function AdminCategoryCreatePage() {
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

  return (
    <main style={mainStyle}>
      <div style={rowStyle}>
        <h1 style={headingStyle}>Create Category</h1>
        <Link href="/admin" style={backLinkStyle}>Back to categories</Link>
      </div>
      <div style={cardWrapStyle}>
        <CategoryCreateForm />
      </div>
    </main>
  );
}
