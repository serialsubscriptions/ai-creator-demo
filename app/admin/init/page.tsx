import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  authorizeFromHeaders,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import { ALL_SEED_CATEGORIES } from '@/lib/admin/seedData';
import SeedInitForm from './SeedInitForm';

const mainStyle: CSSProperties = {
  padding: 24,
  maxWidth: 960,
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
const introStyle: CSSProperties = {
  fontSize: '0.875rem',
  color: 'var(--md-sys-color-on-surface-variant)',
  lineHeight: 1.5,
  marginTop: 0,
};
const sectionHeadingStyle: CSSProperties = {
  fontSize: '1rem',
  fontWeight: 500,
  color: 'var(--md-sys-color-on-surface)',
  margin: '16px 0 8px',
};
const categoryNameStyle: CSSProperties = {
  fontSize: '1.125rem',
  fontWeight: 500,
  color: 'var(--md-sys-color-on-surface)',
  margin: '0 0 8px',
};
const promptListStyle: CSSProperties = {
  listStyle: 'none',
  padding: 0,
  margin: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
};
const promptRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  padding: '8px 12px',
  borderRadius: 8,
  backgroundColor: 'var(--md-sys-color-surface)',
  border: '1px solid var(--md-sys-color-outline-variant)',
};
const promptNameStyle: CSSProperties = {
  flex: 1,
  fontSize: '0.875rem',
  color: 'var(--md-sys-color-on-surface)',
  fontWeight: 500,
};
const badgeBaseStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '2px 10px',
  borderRadius: 999,
  fontSize: '0.75rem',
  fontWeight: 500,
  whiteSpace: 'nowrap',
};
const outputTypeBadgeStyle: CSSProperties = {
  ...badgeBaseStyle,
  backgroundColor: 'var(--md-sys-color-primary-container)',
  color: 'var(--md-sys-color-on-primary-container)',
};
const parentBadgeStyle: CSSProperties = {
  ...badgeBaseStyle,
  backgroundColor: 'var(--md-sys-color-tertiary-container)',
  color: 'var(--md-sys-color-on-tertiary-container)',
};
const dividerStyle: CSSProperties = {
  border: 'none',
  borderTop: '1px solid var(--md-sys-color-outline-variant)',
  margin: '24px 0',
};

export const metadata: Metadata = {
  title: 'Initialize Catalog | Admin | AI Creator',
};

export default async function AdminInitPage() {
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

  const totalPrompts = ALL_SEED_CATEGORIES.reduce(
    (acc, c) => acc + c.prompts.length,
    0,
  );

  return (
    <main style={mainStyle}>
      <div style={rowStyle}>
        <h1 style={headingStyle}>Initialize Catalog</h1>
        <Link href="/admin" style={backLinkStyle}>
          Back to categories
        </Link>
      </div>

      <div style={cardWrapStyle}>
        <p style={introStyle}>
          One-click seed the database with a starter catalog:
          {' '}
          <strong>{ALL_SEED_CATEGORIES.length}</strong> category and
          {' '}
          <strong>{totalPrompts}</strong> advisor prompts. This operation is
          <strong> destructive</strong>: existing rows matched by name are
          <strong> overwritten</strong> to match the seed definition, so any
          admin edits to those rows will be lost. Rows are set to
          {' '}<em>active</em> and ownership is set to your session account.
        </p>

        <hr style={dividerStyle} />

        <h2 style={sectionHeadingStyle}>Preview</h2>

        {ALL_SEED_CATEGORIES.map((category) => (
          <section
            key={category.name}
            style={{ marginBottom: 24 }}
            aria-labelledby={`seed-cat-${category.name}`}
          >
            <h3 id={`seed-cat-${category.name}`} style={categoryNameStyle}>
              {category.name}
            </h3>
            <ul style={promptListStyle}>
              {category.prompts.map((prompt) => (
                <li key={prompt.name} style={promptRowStyle}>
                  <span style={promptNameStyle}>{prompt.name}</span>
                  <span style={outputTypeBadgeStyle}>
                    Asset: {prompt.output_type}
                  </span>
                  {prompt.output_parent_type ? (
                    <span style={parentBadgeStyle}>
                      Parent: {prompt.output_parent_type}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <hr style={dividerStyle} />

        <SeedInitForm />
      </div>
    </main>
  );
}
