import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect, notFound } from 'next/navigation';
import { WRITE_ROLES } from '@/lib/auth/requireAuth';
import { getObjectRecordById } from '@/services/object.service';
import { getObjectAuth } from '@/lib/objects/auth';
import ObjectEditForm from './ObjectEditForm';

const mainStyle = { padding: 24, maxWidth: 560, margin: '0 auto', fontFamily: 'var(--md-ref-typeface-plain)' };
const linkStyle = { color: 'var(--md-sys-color-primary)', textDecoration: 'none', marginBottom: 16, display: 'inline-block' };
const headingStyle = { fontSize: '1.5rem', fontWeight: 400, color: 'var(--md-sys-color-on-surface)', marginBottom: 24 };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const headersList = await headers();
  const auth = await getObjectAuth(headersList, { roles: WRITE_ROLES });
  if (!auth.allowed) {
    return { title: 'Edit Object | AI Creator' };
  }
  const { id } = await params;
  const objectId = parseInt(id, 10);
  if (Number.isNaN(objectId)) {
    return { title: 'Edit Object | AI Creator' };
  }
  const record = await getObjectRecordById(auth.config.prisma, auth.ctx, objectId);
  if (!record) {
    return { title: 'Edit Object | AI Creator' };
  }
  return {
    title: `Edit ${record.name} | AI Creator`,
  };
}

export default async function ObjectEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const headersList = await headers();
  const auth = await getObjectAuth(headersList, { roles: WRITE_ROLES });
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
  if (!record) {
    notFound();
  }

  return (
    <main style={mainStyle}>
      <Link href={`/object/${record.id}`} style={linkStyle}>
        ← Back to Object
      </Link>
      <h1 style={headingStyle}>Edit {record.name}</h1>
      <ObjectEditForm
        objectId={String(record.id)}
        initialName={record.name}
        initialDescription={record.description ?? ''}
        initialFieldsJson={record.fields_json ?? ''}
      />
    </main>
  );
}
