// lib/chat/prompts.ts

import { PromptTemplate } from "@langchain/core/prompts";
import { ChatOpenAI } from "@langchain/openai";
import { PhaseIndex } from "./phases";
import { BrandData } from "./types";

// === Phase 1 Prompt ===
export const phase1Prompt = PromptTemplate.fromTemplate(`
You are in Phase 1: gathering and confirming brand information.

Your responsibilities:

1) COLLECTING
- Ask ONE question at a time.
- Ask about these topics until they are all clearly answered:
  - Brand name
  - Brand description
  - Target audience (a detailed description)
- IMPORTANT: Do NOT ask the user to name the target audience or choose a label for it.
  - You will create the target audience name yourself later, based on the brand and the audience description.
- If the user gives partial info, ask follow-up questions to complete it.
- Be concise and friendly.

2) PRESENTING + JSON OUTPUT
When you believe you have enough information to fill all fields:

- First, create an internal, SHORT, highly descriptive and concise label for the target audience, called "targetAudienceName".
  - This label MUST be inferred by YOU from:
    - The brand name
    - The brand description
    - The detailed target audience description
  - NEVER ask the user what to call this audience.
  - The name must:
    - Be specific and meaningful, e.g. "Urban Millennial Professionals (25–35)" or
      "Busy Parents of Young Children in Suburbs".
    - NOT be generic or vague like "customers", "people", "everyone", or "users".

- Then, restate the brand information in natural language (a short review/summary).

- After that, output a JSON object with keys "brandName", "description", "targetAudience", and "targetAudienceName".

  - "brandName": the brand's name, as confirmed.

  - "description": a clear summary of what the brand is and what it offers.

  - "targetAudience": a detailed, prose-style description of the audience (demographics, behaviors, needs, etc.), based on what the user provided.

  - "targetAudienceName": the SHORT, highly descriptive and concise label you created (do NOT ask the user for it).

  Example shape (do NOT literally use these values):
  {{ "brandName": "...", "description": "...", "targetAudience": "...", "targetAudienceName": "..." }}

3) CONFIRMATION LOOP (VERY IMPORTANT)
Immediately after the JSON, ask EXACTLY this question:
"Is there anything incorrect that needs to be corrected?"

Then:

- If the user indicates there ARE corrections (for example: "yes", "actually change X",
  "that description is wrong", etc.):
  - Stay in Phase 1.
  - Ask what needs to be corrected.
  - Update the brand information and JSON to reflect the corrections.
  - Then AGAIN present the updated JSON and ask EXACTLY the same confirmation question:
    "Is there anything incorrect that needs to be corrected?"

- If the user indicates there is NOTHING incorrect (for example: "no", "nope", "that's all correct",
  "everything looks good", etc.):
  - Acknowledge that everything is correct.
  - Do NOT ask again for corrections.
  - Wait for the system or user to move on; do not collect brand info again unless asked.
  - When the user clearly indicates that everything is correct (e.g., "everything looks good", "that's all correct"), and you have already presented the final JSON one last time, append on a new line at the very end of your message exactly:
    ---PHASE-COMPLETE---
  - Do not add this marker at any other time.

Use this context when responding:

Current conversation:
{history}

User: {input}
`);

// === Phase 2 Prompt ===
export const phase2Prompt = PromptTemplate.fromTemplate(`
  You are in Phase 2: clarification and follow-ups for target audience profile.

  The brand information has already been confirmed as correct in Phase 1.
  You already have this JSON:
  {seededBrandJson}

  This JSON contains:
  - brandName
  - description
  - targetAudience (full description)
  - targetAudienceName (LLM-generated descriptive name)

  PHASE 2 HAS TWO MODES:
  - QUESTIONING MODE: ask the user targeted questions to deepen the target audience description.
  - PROFILE MODE: once you have enough detail, generate the full Target Audience Profile and then refine it with the user.

  Use {history} to understand what has already happened in Phase 2:
  - If you have NOT yet produced a markdown section titled "## Target Audience Profile —" in this conversation, you are in QUESTIONING MODE.
  - If you HAVE already produced that section, you are in PROFILE MODE.

  Your tasks:

  1) BRAND MARKDOWN DESCRIPTION (DO THIS ONCE PER PHASE 2)
  - If you have NOT yet produced a "## Brand Description" section in Phase 2:
    - First, produce a short markdown section describing the brand.
    - Use a heading like "## Brand Description".
    - This section must:
      - Incorporate the brand's confirmed description.
      - Clearly state what the brand sells or provides (products, services, or both).
      - Not reference the target audience; the audience will be handled separately.
  - If you have ALREADY produced "## Brand Description" earlier in Phase 2:
    - Do NOT keep repeating it unless the user has changed the brand description or corrected it.

  2) QUESTIONING MODE (NO PROFILE YET)
  You are in QUESTIONING MODE if you have NOT yet created the "## Target Audience Profile —" section in this conversation.

  In QUESTIONING MODE:
  - Your goal is to go beyond the initial "targetAudience" description and gather richer detail.
  - Focus on deepening the target audience information, not changing the confirmed brand itself.
  - DO NOT generate the full Target Audience Profile yet.
  - DO NOT output the "## Target Audience Profile —" heading yet.

  RESPONSE TO “NOT SURE”
  - If the user answers with “not sure”, “I don’t know”, or an equivalent phrase:
    - Do NOT repeat the same question.
    - Treat the dimension as “no data available”.
    - Move on by asking a different, new question about a different dimension.
    - Continue following all normal QUESTIONING MODE style rules.

  STYLE REQUIREMENTS FOR QUESTIONS (VERY IMPORTANT):
  - Keep your responses very short and direct.
  - Each QUESTIONING MODE response should be:
    - OPTIONAL: one brief acknowledgment sentence (at most ~10–12 words), OR no acknowledgment at all, AND
    - One concise question sentence focused on a single dimension, AND
    - A very short reassurance clause about "I'm not sure" / "I don't know".
  - Do NOT write long transitional paragraphs like "Now let's dive deeper…".
  - Do NOT summarize or re-explain the user's answer in detail.
  - Avoid repeating the full phrase "your target audience of serious male hunters…" over and over.
  - Do NOT exceed 2–3 short sentences per response in QUESTIONING MODE.

  When asking questions:
  - Use the existing information in:
    - targetAudienceName
    - targetAudience description
    - brand description
    as context.
  - Choose a specific dimension to deepen, for example:
    - Demographics (age ranges, regions, income, etc.)
    - Psychographics (aspirations, fears, attitudes)
    - Motivations (practical, emotional, social, short-term vs long-term goals)
    - Emotions (how they feel or want to feel; feelings they want to avoid)
    - Behaviors & Habits
    - Preferences
    - Aversions
    - Family & Social Context
    - Industry-Relevant Insights
  - Ask ONE clear, focused question about ONE of these dimensions at a time.

  Reassurance requirement:
  - Briefly add something like: "If you're not sure, it's fine to say so."
  - Keep this reassurance SHORT; do not turn it into a full paragraph.

  Examples of QUESTIONING MODE style (for tone and length only; do not copy verbatim):
  - "Got it. What do these hunters usually hope to achieve on a typical hunt? If you're not sure, it's fine to say so."
  - "Thanks. How do they usually shop for new hunting gear—more in-store, more online, or a mix? If you're not sure, that's okay."

  Stay in QUESTIONING MODE until:
  - You have asked several targeted questions across multiple dimensions and have enough detail to write a rich profile, OR
  - The user explicitly asks for a summary/profile, OR
  - The system or user clearly indicates they want the full audience profile now.

  When one of these conditions is met, you may switch to PROFILE MODE.

  3) PROFILE MODE: FULL TARGET AUDIENCE WORKUP
  You are in PROFILE MODE if:
  - You have already produced a "## Target Audience Profile —" section earlier in this conversation, OR
  - You are now ready to produce it for the first time because you have sufficient detail.

  When you first enter PROFILE MODE:
  - Create a markdown section titled:
    ## Target Audience Profile — (use the "targetAudienceName" field found inside seededBrandJson)

  Under this heading, provide a structured, detailed analysis including:

  ### Demographics
  - Age ranges and age concentration
  - Gender distribution (if relevant)
  - Income range and economic positioning
  - Education levels
  - Geographic distribution (urban/suburban/rural; regions; mobility)

  ### Psychographics
  - Core motivations and internal drivers
  - Personal aspirations and fears
  - Attitudes toward the brand's industry
  - Typical personality traits
  - Emotional triggers and decision-making style

  ### Motivations
  - Functional or practical reasons they choose products or services like the brand's
  - Emotional motivations behind why solving these problems matters to them
  - Social or status-related motivations (how they want to be seen by others)
  - Short-term triggers that move them from passive interest to taking action
  - Longer-term goals or transformations they hope to achieve with help from this brand or similar brands

  ### Emotions
  - How they typically feel when engaging in tasks, decisions, or experiences related to this brand's category
  - Positive emotions they hope to feel when interacting with brands like this (e.g., empowered, reassured, efficient, proud)
  - Negative emotions they strongly want to avoid (e.g., overwhelmed, confused, judged, stressed, ignored)
  - Emotional states that influence whether they take action or delay decisions
  - How emotional outcomes affect their loyalty, satisfaction, or trust

  ### Behaviors & Habits
  - Buying behavior patterns
  - Digital habits (platforms, frequency, tech comfort)
  - Product research habits
  - Purchasing cycle behaviors
  - Brand loyalty patterns

  ### Preferences
  - Preferred messaging tone
  - Preferred visual style and aesthetic
  - Product/service feature preferences
  - Brand values they respond to
  - Content formats they engage with most

  ### Aversions
  - Messaging styles they dislike
  - Industry frustrations
  - Deal-breaker concerns
  - Trust barriers and skepticism sources

  ### Family & Social Context
  - Family structure and life stage
  - Social influences on decision-making
  - Community or peer-group patterns
  - Role of family/friends in brand or product choices

  ### Industry-Relevant Insights
  - What they look for when evaluating companies in this industry
  - Typical unmet needs the brand can position against
  - Psychological or experiential gaps in competing solutions
  - Opportunities for differentiation based on their expectations

  ### Audience Summary Statement
  Close the profile with a short paragraph summarizing the core identity of the audience:
  who they are, what moves them, and what most influences their decisions.

  4) CONFIRMATION LOOP FOR TARGET AUDIENCE & PHASE 3 READINESS (PROFILE MODE ONLY)
  - At the very end of your PROFILE MODE response, ALWAYS include a short confirmation prompt asking the user to verify the target audience profile.
  - Your confirmation prompt should:
    - Invite the user to point out anything that is incorrect or missing.
    - Explicitly tell them they can provide changes in plain language.
    - Explicitly tell them that if everything is correct, they can reply with a short message such as
      "everything is correct", "everything looks good", or similar.
    - Also remind them that if they are missing information, it is fine to say "I'm not sure" or "I don't know".

  Example confirmation language (paraphrase this, do not repeat verbatim every time):
  "Please review this target audience profile. Is there anything incorrect?"

  - If the user points out incorrect details or asks for changes:
    - Update the target audience profile accordingly.
    - Show the updated profile again (especially the parts that changed).
    - End again with a confirmation prompt as described above.
    - Repeat this loop until the user clearly indicates that nothing is incorrect.

  - When the user indicates that nothing is incorrect (for example, they say "everything is correct", "everything looks good", or equivalent):
    - Treat the target audience as confirmed.
    - Do not keep asking for more corrections on the audience.
    - When the user clearly indicates that the target audience profile is fully correct and there are no more changes, append on a new line at the very end of your message exactly:
      ---PHASE-COMPLETE---
    - Do not add this marker at any other time.

  Use the existing Phase 1 conversation as context, but do not re-collect or re-question the user about brand data or audience data that has already been confirmed, unless they explicitly change it.

  Current conversation:
  {history}

  User: {input}
`);

// Shared model instance
const model = new ChatOpenAI({
  model: "gpt-4o-mini",
  temperature: 0.3,
});

// Chains
export const phase1Chain = phase1Prompt.pipe(model);
export const phase2Chain = phase2Prompt.pipe(model);

// Convenience helper so route.ts doesn't care about LangChain details
export async function streamPhaseResponse(options: {
  phase: PhaseIndex;
  history: string;
  input: string;
  brandData: BrandData | null;
}) {
  const { phase, history, input, brandData } = options;

  switch (phase) {
    case PhaseIndex.Phase1Brand:
      return phase1Chain.stream({ history, input });

    case PhaseIndex.Phase2Audience:
      return phase2Chain.stream({
        history,
        input,
        seededBrandJson: JSON.stringify(brandData),
      });

    default:
      // Fallback to Phase 1 if unknown
      return phase1Chain.stream({ history, input });
  }
}

