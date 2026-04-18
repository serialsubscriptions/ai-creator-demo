import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import SubscriptionBanner from '@/components/SubscriptionBanner';
import ObjectCardActions from '@/components/ObjectCardActions';
import AddAdvisorDrawer from '@/components/AddAdvisorDrawer';
import {
  authorizeFromHeaders,
  buildServiceContext,
  isPlatformAdmin as claimsIsPlatformAdmin,
} from '@/lib/auth/requireAuth';
import {
  getObjectRecordById,
  listObjectRecordsByParentId,
} from '@/services/object.service';
import { listCategories } from '@/services/category.service';
import { listAdvisorPrompts } from '@/services/advisor-prompt.service';

const MAX_TAG_VALUE_LENGTH = 40;
const MAX_TAGS = 8;

function valueToTagStrings(val: unknown): string[] {
  if (val === null || val === undefined) return [];
  if (typeof val === 'string') return val.trim() ? [val.trim()] : [];
  if (typeof val === 'number' || typeof val === 'boolean') return [String(val)];
  if (Array.isArray(val)) {
    const out: string[] = [];
    for (const item of val) {
      if (typeof item === 'string' && item.trim()) out.push(item.trim());
      else if (typeof item === 'number' || typeof item === 'boolean') out.push(String(item));
    }
    return out;
  }
  if (typeof val === 'object') return [];
  return [];
}

function getShortFieldTags(fieldsJson: string | null): { key: string; value: string }[] {
  if (!fieldsJson?.trim()) return [];
  try {
    const parsed = JSON.parse(fieldsJson) as unknown;
    if (parsed === null || typeof parsed !== 'object') return [];
    const entries = Array.isArray(parsed)
      ? (parsed as unknown[]).map((v, i) => [`${i}`, v])
      : Object.entries(parsed);
    const tags: { key: string; value: string }[] = [];
    for (const [key, val] of entries) {
      if (String(key).toLowerCase() === 'name') continue;
      const strings = valueToTagStrings(val);
      for (const str of strings) {
        if (str.length > 0 && str.length <= MAX_TAG_VALUE_LENGTH) {
          tags.push({ key: String(key), value: str });
        }
      }
    }
    return tags.slice(0, MAX_TAGS);
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList);
  if (!auth.authorized) {
    return { title: 'Browse | AI Creator' };
  }

  const ctx = buildServiceContext(auth);
  const { id } = await params;
  const parentId = parseInt(id, 10);
  if (isNaN(parentId)) {
    return { title: 'Browse | AI Creator' };
  }

  const parent = await getObjectRecordById(auth.config.prisma, ctx, parentId);
  if (!parent) {
    return { title: 'Browse | AI Creator' };
  }

  return {
    title: `${parent.name} – Browse | AI Creator`,
  };
}

export default async function BrowsePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList);
  if (!auth.authorized) {
    if (auth.reason === 'no_session' || auth.reason === 'no_claims') {
      return (
        <div style={{ padding: 24, fontFamily: 'var(--md-ref-typeface-plain)' }}>
          Unauthorized
        </div>
      );
    }
    if (auth.reason === 'no_organization') {
      return (
        <div style={{ padding: 24, fontFamily: 'var(--md-ref-typeface-plain)' }}>
          Organization ID not found
        </div>
      );
    }
    return (
      <div style={{ padding: 24, fontFamily: 'var(--md-ref-typeface-plain)' }}>
        Forbidden
      </div>
    );
  }

  const { config } = auth;
  const ctx = buildServiceContext(auth);
  const isPlatformAdmin = claimsIsPlatformAdmin(auth.claims);

  const { id } = await params;
  const parentId = parseInt(id, 10);
  if (isNaN(parentId)) {
    notFound();
  }
  const [parent, children, categories, prompts] = await Promise.all([
    getObjectRecordById(config.prisma, ctx, parentId),
    listObjectRecordsByParentId(config.prisma, ctx, parentId), // Objects with parent_id === parentId only
    listCategories(config.prisma, ctx),
    listAdvisorPrompts(config.prisma, ctx),
  ]);

  if (!parent) {
    notFound();
  }

  // Available output_types: only from children (parent_id === parentId) on this browse page
  const availableOutputTypes = [
    ...new Set(
      children
        .map((c: { template?: { output_type?: string | null } | null }) =>
          c.template?.output_type?.trim()
        )
        .filter((t): t is string => Boolean(t))
    ),
  ];

  const parentOutputType =
    parent.template?.output_type != null
      ? parent.template.output_type.trim()
      : null;

  const activeCategories = categories.filter(
    (c: { status: string }) => c.status === 'active'
  );
  const drawerPrompts = prompts.filter(
    (p: {
      status: string;
      output_parent_type?: string | null;
    }) =>
      p.status === 'active' &&
      parentOutputType != null &&
      p.output_parent_type != null &&
      p.output_parent_type.trim() === parentOutputType
  );

  return (
    <main
      style={{
        padding: 24,
        maxWidth: 1200,
        margin: '0 auto',
        fontFamily: 'var(--md-ref-typeface-plain)',
      }}
    >
      <SubscriptionBanner isPlatformAdmin={isPlatformAdmin} />
      <div style={{ marginBottom: 24 }}>
        <Link
          href="/"
          style={{
            fontSize: '0.875rem',
            color: 'var(--md-sys-color-primary)',
            textDecoration: 'none',
            marginBottom: 8,
            display: 'inline-block',
          }}
        >
          ← Portfolio
        </Link>
        <div
          style={{
            marginTop: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <h1
            style={{
              fontSize: '1.5rem',
              fontWeight: 400,
              color: 'var(--md-sys-color-on-surface)',
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            {parent.name}
            <Link
              href={`/object/${parent.id}`}
              style={{
                fontSize: '0.75rem',
                color: 'var(--md-sys-color-on-surface-variant)',
                textDecoration: 'none',
                fontWeight: 500,
              }}
            >
              View details
            </Link>
          </h1>
          <AddAdvisorDrawer
            categories={activeCategories.map((c: { id: number; name: string }) => ({
              id: c.id,
              name: c.name,
            }))}
            prompts={drawerPrompts.map(
              (p: {
                id: number;
                name: string;
                category_id: number | null;
                required_objects?: string | null;
                output_type?: string | null;
              }) => ({
                id: p.id,
                name: p.name,
                categoryId: p.category_id ?? null,
                requiredObjects: p.required_objects ?? null,
                outputType: p.output_type ?? null,
              })
            )}
            availableOutputTypes={availableOutputTypes}
            parentObjectId={parent.id}
          />
        </div>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: 16,
        }}
      >
        {children.length === 0 ? (
          <div
            style={{
              gridColumn: '1 / -1',
              padding: 24,
              backgroundColor: 'var(--md-sys-color-surface-container-low)',
              borderRadius: 12,
              boxShadow: 'var(--md-sys-elevation-1)',
              color: 'var(--md-sys-color-on-surface-variant)',
              textAlign: 'center',
            }}
          >
            Nothing has been added.
          </div>
        ) : (
          children.map((obj) => {
            const typeDisplay =
              obj.template?.output_type ??
              (obj.template_id != null ? `(template ${obj.template_id} not found)` : '—');
            const descriptionSnippet = obj.description
              ? obj.description.trim().slice(0, 100) +
                (obj.description.trim().length > 100 ? '…' : '')
              : null;
            const fieldTags = getShortFieldTags(obj.fields_json ?? null);
            return (
              <div
                key={obj.id}
                style={{
                  backgroundColor: 'var(--md-sys-color-surface-container-low)',
                  borderRadius: 12,
                  boxShadow: 'var(--md-sys-elevation-1)',
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <Link
                  href={`/object/${obj.id}`}
                  style={{
                    color: 'var(--md-sys-color-primary)',
                    textDecoration: 'none',
                    fontSize: '1.125rem',
                    fontWeight: 500,
                  }}
                >
                  {obj.name}
                </Link>
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.875rem',
                    color: 'var(--md-sys-color-on-surface-variant)',
                  }}
                >
                  {typeDisplay}
                </p>
                {descriptionSnippet && (
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.8125rem',
                      color: 'var(--md-sys-color-on-surface-variant)',
                      lineHeight: 1.4,
                    }}
                  >
                    {descriptionSnippet}
                  </p>
                )}
                {fieldTags.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 6,
                    }}
                  >
                    {fieldTags.map(({ key, value }) => (
                      <span
                        key={key}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '4px 10px',
                          borderRadius: 8,
                          backgroundColor: 'var(--md-sys-color-surface-container-high)',
                          color: 'var(--md-sys-color-on-surface-variant)',
                          fontSize: '0.75rem',
                          fontFamily: 'var(--md-ref-typeface-plain)',
                        }}
                        title={`${key}: ${value}`}
                      >
                        {value}
                      </span>
                    ))}
                  </div>
                )}
                <ObjectCardActions objectId={obj.id} objectName={obj.name} />
              </div>
            );
          })
        )}
      </div>
    </main>
  );
}
