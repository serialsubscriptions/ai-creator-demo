// app/marketer/[id]/page.tsx
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  authorizeFromHeaders,
  buildServiceContext,
  WRITE_ROLES,
} from '@/lib/auth/requireAuth';
import { MarketerChat } from "../components/Chat";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList);
  if (!auth.authorized) {
    return { title: 'Chat | AI Creator' };
  }

  const ctx = buildServiceContext(auth);
  const { id } = await params;
  const brandId = parseInt(id);
  if (isNaN(brandId)) {
    return { title: 'Chat | AI Creator' };
  }

  const { prisma } = auth.config;
  const brand = await prisma.brand.findFirst({
    where: { id: brandId, orgId: ctx.orgId },
  });

  if (!brand) {
    return { title: 'Chat | AI Creator' };
  }

  return { title: `Chat | ${brand.name} | AI Creator` };
}

export default async function MarketerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList, { roles: WRITE_ROLES });
  if (!auth.authorized) {
    redirect('/');
  }

  const { id } = await params;
  return <MarketerChat brandId={id} />;
}
