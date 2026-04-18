// app/marketer/[id]/target/[targetId]/page.tsx
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  authorizeFromHeaders,
  buildServiceContext,
  WRITE_ROLES,
} from '@/lib/auth/requireAuth';
import { MarketerChat } from "../../../components/Chat";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; targetId: string }>;
}): Promise<Metadata> {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList);
  if (!auth.authorized) {
    return { title: 'Chat | AI Creator' };
  }

  const ctx = buildServiceContext(auth);
  const { id, targetId } = await params;
  const brandId = parseInt(id);
  const targetAudienceId = parseInt(targetId);

  if (isNaN(brandId) || isNaN(targetAudienceId)) {
    return { title: 'Chat | AI Creator' };
  }

  const { prisma } = auth.config;
  const brand = await prisma.brand.findFirst({
    where: { id: brandId, orgId: ctx.orgId },
  });

  if (!brand) {
    return { title: 'Chat | AI Creator' };
  }

  const targetAudience = await prisma.targetAudience.findFirst({
    where: { id: targetAudienceId, orgId: ctx.orgId },
  });

  return {
    title: `Chat | ${brand.name}${targetAudience ? ` | ${targetAudience.name}` : ''} | AI Creator`,
  };
}

export default async function MarketerTargetPage({
  params,
}: {
  params: Promise<{ id: string; targetId: string }>;
}) {
  const headersList = await headers();
  const auth = await authorizeFromHeaders(headersList, { roles: WRITE_ROLES });
  if (!auth.authorized) {
    redirect('/');
  }

  const { id, targetId } = await params;
  return <MarketerChat brandId={id} targetId={targetId} />;
}
