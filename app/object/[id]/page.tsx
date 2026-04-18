import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect, notFound } from 'next/navigation';
import { getObjectRecordById } from '@/services/object.service';
import { getObjectAuth } from '@/lib/objects/auth';

function formatFieldValue(val: unknown): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'string') return val.trim() || '—';
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) {
    const parts = val.map((item) =>
      typeof item === 'string' ? item.trim() : typeof item === 'number' || typeof item === 'boolean' ? String(item) : null
    ).filter(Boolean);
    return parts.length > 0 ? (parts as string[]).join(', ') : '—';
  }
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function getAttributesList(fieldsJson: string | null): { key: string; value: string }[] {
  if (!fieldsJson?.trim()) return [];
  try {
    const parsed = JSON.parse(fieldsJson) as unknown;
    if (parsed === null || typeof parsed !== 'object') return [];
    const entries = Array.isArray(parsed)
      ? (parsed as unknown[]).map((v, i) => [`${i}`, v])
      : Object.entries(parsed);
    const out: { key: string; value: string }[] = [];
    for (const [key, val] of entries) {
      if (String(key).toLowerCase() === 'name') continue;
      out.push({ key: String(key), value: formatFieldValue(val) });
    }
    return out;
  } catch {
    return [];
  }
}

const mainStyle = {
  padding: 24,
  maxWidth: 720,
  margin: '0 auto',
  fontFamily: 'var(--md-ref-typeface-plain)',
};
const cardStyle = {
  backgroundColor: 'var(--md-sys-color-surface-container-low)',
  borderRadius: 16,
  boxShadow: 'var(--md-sys-elevation-1)',
  padding: 24,
  marginBottom: 20,
};
const cardTitleStyle = {
  fontSize: '0.875rem',
  fontWeight: 500,
  color: 'var(--md-sys-color-on-surface-variant)',
  marginBottom: 16,
  letterSpacing: '0.05em',
};
const labelStyle = {
  fontSize: '0.75rem',
  fontWeight: 500,
  color: 'var(--md-sys-color-on-surface-variant)',
  marginBottom: 4,
};
const valueStyle = {
  fontSize: '0.9375rem',
  color: 'var(--md-sys-color-on-surface)',
  marginBottom: 16,
  lineHeight: 1.5,
};
const valueStyleLast = { ...valueStyle, marginBottom: 0 };
const metaStyle = {
  fontSize: '0.75rem',
  color: 'var(--md-sys-color-on-surface-variant)',
  marginTop: 8,
};

export async function generateMetadata(
  { params }: { params: Promise<{ id: string }> },
): Promise<Metadata> {
  const headersList = await headers();
  const auth = await getObjectAuth(headersList);
  if (!auth.allowed) return { title: 'Object | AI Creator' };
  const { id } = await params;
  const objectId = parseInt(id, 10);
  if (Number.isNaN(objectId)) return { title: 'Object | AI Creator' };
  const record = await getObjectRecordById(auth.config.prisma, auth.ctx, objectId);
  if (!record) return { title: 'Object Not Found | AI Creator' };
  return { title: `${record.name} | AI Creator` };
}

export default async function ObjectViewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const headersList = await headers();
  const auth = await getObjectAuth(headersList);
  if (!auth.allowed) {
    if (auth.reason === 'unauthorized') redirect('/api/v1/auth/login');
    return <div style={mainStyle}>Forbidden</div>;
  }

  const { id } = await params;
  const objectId = parseInt(id, 10);
  if (Number.isNaN(objectId)) {
    return <div style={mainStyle}>Invalid object ID</div>;
  }

  const record = await getObjectRecordById(auth.config.prisma, auth.ctx, objectId);
  if (!record) notFound();

  const typeDisplay =
    record.template?.output_type ??
    (record.template_id != null ? `(template ${record.template_id})` : '—');
  const attributes = getAttributesList(record.fields_json ?? null);

  const createdObjectTypes =
    record.children
      ?.map((c: { template?: { output_type?: string | null } | null }) =>
        c.template?.output_type?.trim()
      )
      .filter((t): t is string => Boolean(t)) ?? [];
  const distinctCreatedTypes = [...new Set(createdObjectTypes)];

  return (
    <main style={mainStyle}>
      <Link
        href="/"
        style={{
          color: 'var(--md-sys-color-primary)',
          textDecoration: 'none',
          fontSize: '0.875rem',
          fontWeight: 500,
          marginBottom: 20,
          display: 'inline-block',
        }}
      >
        ← Back to Portfolio
      </Link>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <h1
          style={{
            fontSize: '1.75rem',
            fontWeight: 400,
            color: 'var(--md-sys-color-on-surface)',
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          {record.parent ? (
            <>
              <Link
                href={`/browse/${record.parent.id}`}
                style={{
                  color: 'var(--md-sys-color-primary)',
                  textDecoration: 'none',
                }}
              >
                {record.parent.name}
              </Link>
              <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>→</span>
              {record.name}
            </>
          ) : (
            record.name
          )}
        </h1>
        {record.children && record.children.length > 0 && (
          <Link
            href={`/browse/${record.id}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '10px 24px',
              border: '1px solid var(--md-sys-color-outline)',
              color: 'var(--md-sys-color-primary)',
              borderRadius: 20,
              fontWeight: 500,
              fontSize: '0.875rem',
              textDecoration: 'none',
            }}
          >
            Browse children ({record.children.length})
          </Link>
        )}
        <Link
          href={`/object/${record.id}/edit`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '10px 24px',
            backgroundColor: 'var(--md-sys-color-primary)',
            color: 'var(--md-sys-color-on-primary)',
            borderRadius: 20,
            fontWeight: 500,
            fontSize: '0.875rem',
            textDecoration: 'none',
          }}
        >
          Edit
        </Link>
      </div>

      <section style={cardStyle}>
        <h2 style={cardTitleStyle}>Overview</h2>
        <div style={labelStyle}>Type</div>
        <div style={valueStyle}>{typeDisplay}</div>
        {distinctCreatedTypes.length > 0 && (
          <>
            <div style={labelStyle}>Object types created</div>
            <div style={valueStyle}>
              {distinctCreatedTypes.join(', ')}
            </div>
          </>
        )}
        <div style={labelStyle}>Creator</div>
        <div style={valueStyle}>{record.owner_name}</div>
        <div style={labelStyle}>Description</div>
        <div
          style={{
            ...valueStyleLast,
            lineHeight: 1.6,
            whiteSpace: 'pre-wrap',
          }}
        >
          {record.description ?? (
            <span style={{ fontStyle: 'italic', color: 'var(--md-sys-color-on-surface-variant)' }}>
              No description
            </span>
          )}
        </div>
      </section>

      {attributes.length > 0 && (
        <section style={cardStyle}>
          <h2 style={cardTitleStyle}>Attributes</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {attributes.map(({ key, value }) => (
              <div key={key}>
                <div style={labelStyle}>{key}</div>
                <div style={valueStyleLast}>{value}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div style={metaStyle}>
        Created {new Date(record.created_at).toLocaleString()}
        {' · '}
        Updated {new Date(record.updated_at).toLocaleString()}
      </div>
    </main>
  );
}
