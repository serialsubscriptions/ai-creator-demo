// app/api/v1/chat/route.ts

import {
  type UIMessage,
  createUIMessageStream,
  createUIMessageStreamResponse,
} from "ai";
import { toUIMessageStream } from "@ai-sdk/langchain";

import {
  authorize,
  isPlatformAdmin,
  WRITE_ROLES,
} from "@/lib/auth/requireAuth";
import { checkSubscriptionStatus } from "@/lib/usage/checkSubscriptionStatus";
import { PhaseIndex, getNextPhase, phaseConfig } from "@/lib/chat/phases";
import { streamPhaseResponse } from "@/lib/chat/prompts";
import { deriveConversationState } from "@/lib/chat/conversationState";
import {
  getBrandIdFromMessages,
  getPhaseFromMessages,
  getTargetAudienceIdFromMessages,
  extractTargetAudienceProfileFromMessages,
} from "@/lib/chat/messageUtils";
import { didCompleteCurrentPhase } from "@/lib/chat/phaseCompletion";
import { createFilteredChunkStream } from "@/lib/chat/markerFilter";
import {
  updateBrandFromBrandData,
  createTargetAudiencesForBrand,
  updateTargetAudienceFromPhase2,
} from "@/lib/chat/brandPersistence";
import { countTotalTokens } from "@/lib/chat/tokenLogging";

export const runtime = "nodejs";

export async function POST(req: Request) {
  // ----- AUTH CHECK -----
  const auth = await authorize(req, { roles: WRITE_ROLES });
  if (!auth.authorized) return auth.response;

  const cookieHeader = req.headers.get('cookie');
  const isAdmin = isPlatformAdmin(auth.claims);
  const isSubscriptionActive = await checkSubscriptionStatus(
    auth.config,
    cookieHeader,
  );
  if (!isAdmin && !isSubscriptionActive) {
    return new Response(
      JSON.stringify({ error: "Unauthorized: Active subscription required" }),
      {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  // ----- CHAT LOGIC -----
  const body = await req.json();
  const messages: UIMessage[] = body.messages;

  const brandId = getBrandIdFromMessages(messages);
  if (!brandId) {
    return new Response(
      JSON.stringify({
        error:
          "Brand ID is required. Please provide brandId in message metadata.",
      }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  const currentPhaseIndex = getPhaseFromMessages(messages, 0);
  // Narrow to PhaseIndex; unsafe cast is acceptable if we trust UI
  const currentPhase = currentPhaseIndex as PhaseIndex;

  const {
    conversationalMessages,
    history,
    input,
    brandData,
  } = deriveConversationState(messages);

  // Create the UI message stream that can emit data parts
  const stream = createUIMessageStream({
    async execute({ writer }) {
      // 1) Run the chain and stream with rolling marker filter
      const langchainStream = await streamPhaseResponse({
        phase: currentPhase,
        history,
        input,
        brandData,
      });

      const marker = phaseConfig[currentPhase].completeMarker;
      let rawFullResponseText = "";

      // Create filtered stream that removes markers on the fly while maintaining streaming
      const { stream: filteredChunkStream, processingComplete } =
        await createFilteredChunkStream(
          langchainStream,
          marker,
          (raw) => {
            rawFullResponseText = raw; // update as we go
          },
        );

      // Feed the filtered stream into toUIMessageStream
      const lcUiStream = toUIMessageStream(filteredChunkStream);
      writer.merge(lcUiStream);

      // Wait for stream processing to complete so rawFullResponseText is fully accumulated
      rawFullResponseText = await processingComplete;

      // 2) Log token estimate (history + user input only)
      const tokenPrompt = `${history}\nUser: ${input}`;
      await countTotalTokens({
        req,
        brandId,
        conversationalText: tokenPrompt,
        responseText: rawFullResponseText,
      });

      // 3) Phase completion detection (using raw text with markers)
      const phaseCompletedNow = didCompleteCurrentPhase(
        currentPhase,
        rawFullResponseText,
      );

      // Determine the phase to report back to UI
      // If phase completed, advance to next phase; otherwise stay on current phase
      let phaseToReport: PhaseIndex = currentPhase;
      if (phaseCompletedNow) {
        const nextPhase = getNextPhase(currentPhase);
        if (nextPhase !== null) {
          phaseToReport = nextPhase;
        }

        // Phase-specific side effects:
        if (currentPhase === PhaseIndex.Phase1Brand && brandData) {
          // This is where we do the brand update & target audience creation ONCE
          const updatedBrand = await updateBrandFromBrandData(
            req,
            brandId,
            brandData,
          );

          if (updatedBrand) {
            writer.write({
              type: "data-brand",
              id: `brand-${updatedBrand.id}`,
              data: {
                id: updatedBrand.id,
                name: updatedBrand.name,
                description: updatedBrand.description,
              },
            });

            const createdTargetAudiences = await createTargetAudiencesForBrand(
              req,
              updatedBrand.id,
              brandData,
            );

            if (
              createdTargetAudiences &&
              Array.isArray(createdTargetAudiences) &&
              createdTargetAudiences.length > 0
            ) {
              const firstItem = createdTargetAudiences[0];
              const itemId = firstItem && typeof firstItem === 'object' && 'id' in firstItem 
                ? firstItem.id 
                : 'unknown';
              writer.write({
                type: "data-target-audience",
                id: `target-audience-${itemId}`,
                data: createdTargetAudiences,
              });
            }
          }
        }

        if (currentPhase === PhaseIndex.Phase2Audience) {
          // This is where we update the target audience with the refined profile
          const targetAudienceId = getTargetAudienceIdFromMessages(messages);
          const profileMarkdown = extractTargetAudienceProfileFromMessages(
            conversationalMessages
          );

          if (targetAudienceId && profileMarkdown) {
            // Get existing target audience name from brandData if available
            const existingName = brandData?.targetAudienceName || undefined;

            const updatedTargetAudience = await updateTargetAudienceFromPhase2(
              req,
              targetAudienceId,
              profileMarkdown,
              existingName
            );

            if (updatedTargetAudience) {
              writer.write({
                type: "data-target-audience",
                id: `target-audience-${updatedTargetAudience.id}`,
                data: [
                  {
                    id: updatedTargetAudience.id,
                    name: updatedTargetAudience.name,
                    description: updatedTargetAudience.description,
                  },
                ],
              });
            }
          }
        }
      }

      // 4) Always tell the UI what phase we're in (updated if phase completed)
      writer.write({
        type: "data-phase",
        id: `phase-${phaseToReport}`,
        data: {
          currentPhase: phaseToReport,
        },
      });
    },
  });

  return createUIMessageStreamResponse({ stream });
}
