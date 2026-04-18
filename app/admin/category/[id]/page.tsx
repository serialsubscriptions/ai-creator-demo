import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect, notFound } from 'next/navigation';
import {
  authorizeFromHeaders,
  buildServiceContext,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import { getCategoryById } from '@/services/category.service';
import { listAdvisorPromptsByCategoryId } from '@/services/advisor-prompt.service';

const mainStyle = {
  padding: 24,
  maxWidth: 1200,
  margin: '0 auto',
  fontFamily: 'var(--md-ref-typeface-plain)',
};
const headingStyle = {
  fontSize: '1.5rem',
  fontWeight: 400,
  color: 'var(--md-sys-color-on-surface)',
  marginBottom: 24,
};
const rowStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 24,
};
const linkStyle = {
  color: 'var(--md-sys-color-primary)',
  textDecoration: 'none',
  fontSize: '0.875rem',
  fontWeight: 500,
};
const tableWrapStyle = {
  overflowX: 'auto' as const,
  backgroundColor: 'var(--md-sys-color-surface-container-low)',
  borderRadius: 12,
  boxShadow: 'var(--md-sys-elevation-1)',
};
const tableStyle = { width: '100%', borderCollapse: 'collapse' as const };
const thStyle = {
  textAlign: 'left' as const,
  padding: '12px 16px',
  fontWeight: 500,
  color: 'var(--md-sys-color-on-surface)',
  borderBottom: '1px solid var(--md-sys-color-outline-variant)',
};
const tdStyle = {
  padding: '12px 16px',
  color: 'var(--md-sys-color-on-surface)',
  borderBottom: '1px solid var(--md-sys-color-outline-variant)',
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList, {
    roles: PLATFORM_ADMIN_ROLES,
  });
  if (!auth.authorized) return { title: 'Admin | AI Creator' };

  const { id: idString } = await params;
  const id = parseInt(idString, 10);
  if (isNaN(id)) return { title: 'Admin | AI Creator' };

  const ctx = buildServiceContext(auth);
  const category = await getCategoryById(auth.config.prisma, ctx, id);
  if (!category) return { title: 'Admin | AI Creator' };
  return { title: `${category.name} | Admin | AI Creator` };
}

export default async function AdminCategoryPage({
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
  const [category, prompts] = await Promise.all([
    getCategoryById(auth.config.prisma, ctx, id),
    listAdvisorPromptsByCategoryId(auth.config.prisma, ctx, id),
  ]);

  if (!category) {
    notFound();
  }

  return (
    <main style={mainStyle}>
      <div style={rowStyle}>
        <h1 style={headingStyle}>{category.name}</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link
            href={`/admin/category/${category.id}/prompt/create`}
            style={{
              ...linkStyle,
              padding: '10px 24px',
              backgroundColor: 'var(--md-sys-color-primary)',
              color: 'var(--md-sys-color-on-primary)',
              borderRadius: 20,
            }}
          >
            Add Prompt
          </Link>
          <Link
            href="/admin"
            style={{
              ...linkStyle,
              padding: '10px 24px',
              border: '1px solid var(--md-sys-color-outline)',
              borderRadius: 20,
            }}
          >
            Back to categories
          </Link>
        </div>
      </div>
      <div style={{ marginBottom: 16 }}>
        <Link href={`/admin/category/${category.id}/edit`} style={linkStyle}>
          Edit category
        </Link>
      </div>
      <div style={tableWrapStyle}>
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={thStyle}>Name</th>
              <th style={thStyle}>Owner</th>
              <th style={thStyle}>Status</th>
              <th style={thStyle}>Next template</th>
              <th style={thStyle}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {prompts.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  style={{
                    ...tdStyle,
                    textAlign: 'center',
                    color: 'var(--md-sys-color-on-surface-variant)',
                  }}
                >
                  No advisor prompts in this category
                </td>
              </tr>
            ) : (
              prompts.map((p) => (
                <tr key={p.id}>
                  <td style={{ ...tdStyle, fontWeight: 500 }}>{p.name}</td>
                  <td style={tdStyle}>
                    {p.owner_name} ({p.owner_email})
                  </td>
                  <td style={tdStyle}>
                    <span
                      style={{
                        color:
                          p.status === 'active'
                            ? 'var(--md-sys-color-primary)'
                            : p.status === 'archive'
                              ? 'var(--md-sys-color-on-surface-variant)'
                              : 'var(--md-sys-color-tertiary)',
                      }}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td style={tdStyle}>{p.next_template ? p.next_template.name : '—'}</td>
                  <td style={{ ...tdStyle, display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Link href={`/advisor/${p.id}`} style={linkStyle}>
                      Chat
                    </Link>
                    <Link
                      href={`/admin/category/${category.id}/prompt/${p.id}/edit`}
                      style={linkStyle}
                    >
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
