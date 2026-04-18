// app/api/v1/advisor/[id]/chat/route.ts
// POST /api/v1/advisor/:id/chat - Stream chat response using advisor prompt template.

import type { UIMessage } from 'ai';
import {
  createUIMessageStream,
  createUIMessageStreamResponse,
} from 'ai';
import { toUIMessageStream } from '@ai-sdk/langchain';
import { AdvisorPromptStatus } from '@prisma/client';

import {
  authorize,
  buildServiceContext,
  isPlatformAdmin as claimsIsPlatformAdmin,
  WRITE_ROLES,
} from '@/lib/auth/requireAuth';
import { getSSI } from '@/lib/ssi';
import { checkSubscriptionStatus } from '@/lib/usage/checkSubscriptionStatus';
import { countTokensForAggregate } from '@/lib/chat/tokenLogging';
import { createFilteredChunkStream } from '@/lib/chat/markerFilter';
import {
  getAdvisorPromptById,
  getPromptTemplate,
} from '@/services/advisor-prompt.service';
import { deriveAdvisorConversationState } from '@/lib/advisor/conversationState';
import { streamAdvisorResponse } from '@/lib/advisor/prompts';
import {
  didCompleteAdvisorPhase,
  ADVISOR_COMPLETE_MARKER,
} from '@/lib/advisor/phaseCompletion';
import { createObjectRecordFromAdvisorChat } from '@/lib/advisor/objectPersistence';
import { reportAdGenerationEvent } from '@/lib/usage/reportUsageEvent';
import { subDebug } from '@/lib/usage/debug';
import { chatDebug } from '@/lib/chat/debug';

export const runtime = 'nodejs';

function getPromptIdFromMessages(msgs: UIMessage[]): number | null {
  for (const m of msgs) {
    if (m.role !== 'user') continue;
    const meta = (m as UIMessage & { metadata?: unknown }).metadata;
    if (
      meta &&
      typeof meta === 'object' &&
      'promptId' in meta &&
      meta.promptId !== undefined &&
      meta.promptId !== null
    ) {
      const numeric = Number(meta.promptId);
      if (!Number.isNaN(numeric)) return numeric;
    }
  }
  return null;
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorize(req, { roles: WRITE_ROLES });
  if (!auth.authorized) return auth.response;

  const cookieHeader = req.headers.get('cookie');
  const isAdmin = claimsIsPlatformAdmin(auth.claims);
  const isSubscriptionActive = await checkSubscriptionStatus(
    auth.config,
    cookieHeader,
  );
  if (!isAdmin && !isSubscriptionActive) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized: Active subscription required' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const { id: idString } = await params;
  const promptId = parseInt(idString, 10);
  if (isNaN(promptId)) {
    return new Response(JSON.stringify({ error: 'Invalid prompt ID' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = await req.json();
  const messages: UIMessage[] = body.messages ?? [];
  const bodyParentId =
    body.parentId != null
      ? typeof body.parentId === 'number'
        ? body.parentId
        : typeof body.parentId === 'string'
          ? parseInt(body.parentId, 10)
          : null
      : null;
  const parentId =
    bodyParentId != null && !Number.isNaN(bodyParentId) ? bodyParentId : null;

  const bodySelectedIds = body.selectedObjectIds;
  const selectedObjectIds: number[] =
    Array.isArray(bodySelectedIds) && bodySelectedIds.length > 0
      ? bodySelectedIds
          .map((v: unknown) => (typeof v === 'number' ? v : parseInt(String(v), 10)))
          .filter((n) => !Number.isNaN(n) && n > 0)
      : [];

  const msgPromptId = getPromptIdFromMessages(messages);
  if (msgPromptId !== null && msgPromptId !== promptId) {
    return new Response(
      JSON.stringify({ error: 'Prompt ID in metadata does not match URL' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const ctx = buildServiceContext(auth);
  const promptRecord = await getAdvisorPromptById(
    auth.config.prisma,
    ctx,
    promptId,
  );
  if (!promptRecord) {
    return new Response(JSON.stringify({ error: 'Prompt not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (promptRecord.status !== AdvisorPromptStatus.active) {
    return new Response(
      JSON.stringify({ error: 'Only active prompts can be used for chat' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const promptText = await getPromptTemplate(
    auth.config.prisma,
    ctx,
    promptId,
    parentId,
    selectedObjectIds,
  );
  if (!promptText || !promptText.trim()) {
    return new Response(
      JSON.stringify({ error: 'Prompt template is empty' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }

  chatDebug(
    '[advisor/chat] promptId=%d populated prompt template:\\n%s',
    promptId,
    promptText,
  );

  const { conversationalMessages, history, input } =
    deriveAdvisorConversationState(messages);

  // Rebuild a session for downstream owner-email / owner-name claim lookups
  // in createObjectRecordFromAdvisorChat. requireAuth already verified the
  // session for this request.
  const session = getSSI(auth.config).session(req);

  const stream = createUIMessageStream({
    async execute({ writer }) {
      const langchainStream = await streamAdvisorResponse({
        promptText,
        history,
        input,
      });

      let rawFullResponseText = '';

      const { stream: filteredChunkStream, processingComplete } =
        await createFilteredChunkStream(
          langchainStream,
          ADVISOR_COMPLETE_MARKER,
          (raw) => {
            rawFullResponseText = raw;
          },
        );

      const lcUiStream = toUIMessageStream(filteredChunkStream);
      writer.merge(lcUiStream);

      rawFullResponseText = await processingComplete;

      const tokenPrompt = `${history}\nUser: ${input}`;
      await countTokensForAggregate({
        req,
        aggregateId: promptId,
        aggregateName: `Advisor ${promptRecord.name} (${promptId})`,
        conversationalText: tokenPrompt,
        responseText: rawFullResponseText,
      });

      const phaseComplete = didCompleteAdvisorPhase(rawFullResponseText);

      const hasMarker = rawFullResponseText.includes(ADVISOR_COMPLETE_MARKER);
      chatDebug(
        '[advisor/chat] promptId=%d responseLength=%d hasMarker=%s phaseComplete=%s conversationalMessages=%d',
        promptId,
        rawFullResponseText.length,
        hasMarker,
        phaseComplete,
        conversationalMessages.length,
      );
      if (!phaseComplete && rawFullResponseText.length > 0) {
        const tail = rawFullResponseText.slice(-300).replace(/\n/g, ' ');
        chatDebug(
          '[advisor/chat] response tail (last 300 chars): %s',
          tail,
        );
      }

      if (!phaseComplete) {
        subDebug(
          'advisor/chat: AdGenerations not reported (phase not complete this turn)',
          { promptId, responseLen: rawFullResponseText.length },
        );
      }

      if (phaseComplete) {
        const created = await createObjectRecordFromAdvisorChat({
          prisma: auth.config.prisma,
          session,
          promptId,
          conversationalMessages,
          orgId: ctx.orgId,
          actorUserId: ctx.actorUserId,
          role: ctx.role,
          parentId: parentId ?? undefined,
        });

        if (created) {
          subDebug(
            'advisor/chat: ObjectRecord created, reporting AdGenerations',
            { promptId, objectId: created.id, objectName: created.name },
          );
          chatDebug(
            '[advisor/chat] object created id=%d name=%s',
            created.id,
            created.name,
          );

          await reportAdGenerationEvent({
            req,
            object: { id: created.id, name: created.name },
            metadata: {
              source: 'api/v1/advisor/chat',
              promptId,
              promptName: promptRecord.name,
              parentId: parentId ?? null,
            },
          });

          writer.write({
            type: 'data-object-record',
            id: `object-record-${created.id}`,
            data: { id: created.id, name: created.name },
          });
        } else {
          chatDebug(
            '[advisor/chat] phase complete but object NOT created (check [advisor/object] and [advisor/extraction] logs)',
          );
          subDebug(
            'advisor/chat: AdGenerations not reported (phase complete but ObjectRecord NOT created)',
            { promptId },
          );
        }
      }
    },
  });

  return createUIMessageStreamResponse({ stream });
}
