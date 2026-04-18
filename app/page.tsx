import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import SubscriptionBanner from '@/components/SubscriptionBanner';
import ObjectCardActions from '@/components/ObjectCardActions';
import AddAdvisorDrawer from '@/components/AddAdvisorDrawer';
import {
  authorizeFromHeaders,
  buildServiceContext,
  isPlatformAdmin as claimsIsPlatformAdmin,
} from '@/lib/auth/requireAuth';
import { listObjectRecords } from '@/services/object.service';
import { listCategories } from '@/services/category.service';
import { listAdvisorPrompts } from '@/services/advisor-prompt.service';
import { subDebug } from '@/lib/usage/debug';

const MAX_TAG_VALUE_LENGTH = 40;
const MAX_TAGS = 8;

type RootObject = {
  id: number;
  name: string;
  description?: string | null;
  template?: { output_type?: string | null } | null;
  template_id?: number | null;
  fields_json?: string | null;
};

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

export const metadata: Metadata = {
  title: 'Portfolio | AI Creator',
};

export default async function HomePage() {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList);

  if (!auth.authorized) {
    if (auth.reason === 'no_session' || auth.reason === 'no_claims') {
      return <div style={{ padding: 24, fontFamily: 'var(--md-ref-typeface-plain)' }}>Unauthorized</div>;
    }
    if (auth.reason === 'no_organization') {
      return <div style={{ padding: 24, fontFamily: 'var(--md-ref-typeface-plain)' }}>Organization ID not found</div>;
    }
    return <div style={{ padding: 24, fontFamily: 'var(--md-ref-typeface-plain)' }}>Forbidden</div>;
  }

  const { config } = auth;
  const ctx = buildServiceContext(auth);
  const isPlatformAdmin = claimsIsPlatformAdmin(auth.claims);
  const organizationName = auth.claims.organization_name as string | undefined;

  const [objects, categories, prompts]: [
    RootObject[],
    { id: number; name: string; status: string }[],
    { id: number; name: string; status: string; output_parent_type?: string | null; category_id: number | null }[],
  ] = await Promise.all([
    listObjectRecords(config.prisma, ctx, {
      rootsOnly: true,
    }),
    listCategories(config.prisma, ctx),
    listAdvisorPrompts(config.prisma, ctx),
  ]);

  const availableOutputTypes = [
    ...new Set(
      objects
        .map((o: { template?: { output_type?: string | null } | null }) =>
          o.template?.output_type?.trim()
        )
        .filter((t): t is string => Boolean(t))
    ),
  ];
  const activeCategories = categories.filter(
    (c: { status: string }) => c.status === 'active'
  );
  const drawerPrompts = prompts.filter(
    (p: { status: string; output_parent_type?: string | null }) =>
      p.status === 'active' &&
      (!p.output_parent_type || p.output_parent_type.trim() === '')
  );

  subDebug('HomePage: data for AddAdvisorDrawer', {
    orgId: ctx.orgId,
    role: ctx.role,
    categoriesFromDb: categories.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status,
    })),
    categoriesFromDbCount: categories.length,
    activeCategoriesCount: activeCategories.length,
    promptsFromDbCount: prompts.length,
    promptsByStatus: prompts.reduce<Record<string, number>>((acc, p) => {
      acc[p.status] = (acc[p.status] ?? 0) + 1;
      return acc;
    }, {}),
    drawerPromptsCount: drawerPrompts.length,
    availableOutputTypes,
  });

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
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <h1
          style={{
            fontSize: '1.5rem',
            fontWeight: 400,
            color: 'var(--md-sys-color-on-surface)',
            margin: 0,
          }}
        >
          {organizationName ? `${organizationName} Portfolio` : 'Portfolio'}
        </h1>
        <AddAdvisorDrawer
          categories={activeCategories.map((c: { id: number; name: string }) => ({
            id: c.id,
            name: c.name,
          }))}
          prompts={drawerPrompts.map((p: { id: number; name: string; category_id: number | null; output_type?: string | null }) => ({
            id: p.id,
            name: p.name,
            categoryId: p.category_id ?? null,
            outputType: p.output_type ?? null,
          }))}
          availableOutputTypes={availableOutputTypes}
        />
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: 16,
        }}
      >
        {objects.length === 0 ? (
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
            No objects found
          </div>
        ) : (
          objects.map((obj) => {
            const typeDisplay = obj.template?.output_type ?? (obj.template_id != null ? `(template ${obj.template_id} not found)` : '—');
            const descriptionSnippet = obj.description
              ? obj.description.trim().slice(0, 100) + (obj.description.trim().length > 100 ? '…' : '')
              : null;
            const fieldTags = getShortFieldTags(obj.fields_json ?? null);
            return (
              <div
                key={obj.id}
                className="object-card"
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
                  href={`/browse/${obj.id}`}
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
