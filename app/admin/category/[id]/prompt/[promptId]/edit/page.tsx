import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect, notFound } from 'next/navigation';
import {
  authorizeFromHeaders,
  buildServiceContext,
  PLATFORM_ADMIN_ROLES,
} from '@/lib/auth/requireAuth';
import { getCategoryById } from '@/services/category.service';
import { getAdvisorPromptById, getDistinctOutputTypes } from '@/services/advisor-prompt.service';
import PromptEditForm from './PromptEditForm';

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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; promptId: string }>;
}): Promise<Metadata> {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList, {
    roles: PLATFORM_ADMIN_ROLES,
  });
  if (!auth.authorized) return { title: 'Edit Prompt | Admin | AI Creator' };

  const { id: idString, promptId: pid } = await params;
  const categoryId = parseInt(idString, 10);
  const promptId = parseInt(pid, 10);
  if (Number.isNaN(categoryId) || Number.isNaN(promptId)) {
    return { title: 'Edit Prompt | Admin | AI Creator' };
  }
  const ctx = buildServiceContext(auth);
  const [category, prompt] = await Promise.all([
    getCategoryById(auth.config.prisma, ctx, categoryId),
    getAdvisorPromptById(auth.config.prisma, ctx, promptId),
  ]);
  if (!category || !prompt) {
    return { title: 'Edit Prompt | Admin | AI Creator' };
  }
  return {
    title: `Edit ${prompt.name} | ${category.name} | Admin | AI Creator`,
  };
}

export default async function AdminCategoryPromptEditPage({
  params,
}: {
  params: Promise<{ id: string; promptId: string }>;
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

  const { id: idString, promptId: pid } = await params;
  const categoryId = parseInt(idString, 10);
  const promptId = parseInt(pid, 10);
  if (Number.isNaN(categoryId) || Number.isNaN(promptId)) {
    notFound();
  }

  const ctx = buildServiceContext(auth);
  const [category, prompt] = await Promise.all([
    getCategoryById(auth.config.prisma, ctx, categoryId),
    getAdvisorPromptById(auth.config.prisma, ctx, promptId),
  ]);

  if (!category || !prompt) {
    notFound();
  }

  const [availableOutputTypesForParent, availableOutputTypesForRequired] =
    await Promise.all([
      getDistinctOutputTypes(auth.config.prisma, ctx, prompt.output_type ?? null),
      getDistinctOutputTypes(auth.config.prisma, ctx, null),
    ]);

  const initialRequiredObjects = (prompt.required_objects ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const availableOutputTypesForRequiredWithOrphans = [
    ...new Set([
      ...availableOutputTypesForRequired,
      ...initialRequiredObjects,
    ]),
  ].sort();

  return (
    <main style={mainStyle}>
      <div style={rowStyle}>
        <h1 style={headingStyle}>Edit prompt – {prompt.name}</h1>
        <Link href={`/admin/category/${category.id}`} style={backLinkStyle}>
          Back to category
        </Link>
      </div>
      <div style={cardWrapStyle}>
        <p
          style={{
            fontSize: '0.875rem',
            color: 'var(--md-sys-color-on-surface-variant)',
            margin: '0 0 16px 0',
          }}
        >
          Category: <strong style={{ color: 'var(--md-sys-color-on-surface)' }}>{category.name}</strong>
        </p>
        <PromptEditForm
        categoryId={category.id}
        promptId={prompt.id}
        initialName={prompt.name}
        initialPrompt={prompt.prompt}
        initialStatus={prompt.status as 'draft' | 'active' | 'archive'}
        initialCreateOutput={prompt.create_output}
        initialOutputType={prompt.output_type ?? ''}
        initialOutputParentType={prompt.output_parent_type ?? ''}
        availableOutputTypesForParent={availableOutputTypesForParent}
        availableOutputTypesForRequired={availableOutputTypesForRequiredWithOrphans}
        initialRequiredObjects={initialRequiredObjects}
        initialOutputFieldsJson={prompt.output_fields_json ?? ''}
      />
      </div>
    </main>
  );
}
