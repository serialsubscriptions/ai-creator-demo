import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  authorizeFromHeaders,
  buildServiceContext,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import { listCategories } from '@/services/category.service';

const mainStyle = { padding: 24, maxWidth: 1200, margin: '0 auto', fontFamily: 'var(--md-ref-typeface-plain)' };
const headingStyle = { fontSize: '1.5rem', fontWeight: 400, color: 'var(--md-sys-color-on-surface)', marginBottom: 24 };
const rowStyle = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 };
const linkStyle = { color: 'var(--md-sys-color-primary)', textDecoration: 'none', fontSize: '0.875rem', fontWeight: 500 };
const tableWrapStyle = { overflowX: 'auto' as const, backgroundColor: 'var(--md-sys-color-surface-container-low)', borderRadius: 12, boxShadow: 'var(--md-sys-elevation-1)' };
const tableStyle = { width: '100%', borderCollapse: 'collapse' as const };
const thStyle = { textAlign: 'left' as const, padding: '12px 16px', fontWeight: 500, color: 'var(--md-sys-color-on-surface)', borderBottom: '1px solid var(--md-sys-color-outline-variant)' };
const tdStyle = { padding: '12px 16px', color: 'var(--md-sys-color-on-surface)', borderBottom: '1px solid var(--md-sys-color-outline-variant)' };

export const metadata: Metadata = {
  title: 'Admin – Categories | AI Creator',
};

export default async function AdminCategoriesPage() {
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
        <h1 style={headingStyle}>Admin – All Categories</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link
            href="/admin/init"
            style={{
              ...linkStyle,
              padding: '10px 24px',
              border: '1px solid var(--md-sys-color-outline)',
              borderRadius: 20,
            }}
          >
            Initialize
          </Link>
          <Link
            href="/admin/category/sort"
            style={{
              ...linkStyle,
              padding: '10px 24px',
              border: '1px solid var(--md-sys-color-outline)',
              borderRadius: 20,
            }}
          >
            Sort
          </Link>
          <Link
            href="/admin/category/create"
            style={{
              ...linkStyle,
              padding: '10px 24px',
              backgroundColor: 'var(--md-sys-color-primary)',
              color: 'var(--md-sys-color-on-primary)',
              borderRadius: 20,
            }}
          >
            Create Category
          </Link>
        </div>
      </div>
      <div style={tableWrapStyle}>
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={thStyle}>Name</th>
              <th style={thStyle}>Owner</th>
              <th style={thStyle}>Status</th>
              <th style={thStyle}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ ...tdStyle, textAlign: 'center', color: 'var(--md-sys-color-on-surface-variant)' }}>
                  No categories found
                </td>
              </tr>
            ) : (
              categories.map((c) => (
                <tr key={c.id}>
                  <td style={tdStyle}>
                    <Link href={`/admin/category/${c.id}`} style={linkStyle}>
                      {c.name}
                    </Link>
                  </td>
                  <td style={tdStyle}>{c.owner_email ?? '—'}</td>
                  <td style={tdStyle}>
                    <span
                      style={{
                        color:
                          c.status === 'active'
                            ? 'var(--md-sys-color-primary)'
                            : c.status === 'archive'
                              ? 'var(--md-sys-color-on-surface-variant)'
                              : 'var(--md-sys-color-tertiary)',
                      }}
                    >
                      {c.status}
                    </span>
                  </td>
                  <td style={tdStyle}>
                    <Link href={`/admin/category/${c.id}/edit`} style={linkStyle}>
                      Edit
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
