// lib/advisor/prompts.ts
// Build PromptTemplate from advisor prompt text and stream responses.

import { PromptTemplate } from "@langchain/core/prompts";
import { ChatOpenAI } from "@langchain/openai";

const model = new ChatOpenAI({
  model: "gpt-4o-mini",
  temperature: 0.3,
});

/**
 * Build a prompt template from raw prompt text.
 * Wraps the prompt so {history} and {input} are always available.
 */
export function buildAdvisorPromptTemplate(promptText: string): PromptTemplate {
  const wrapped = `${promptText}

Current conversation:
{history}

User: {input}`;

  return PromptTemplate.fromTemplate(wrapped);
}

/**
 * Stream a response using an advisor prompt template.
 */
export async function streamAdvisorResponse(options: {
  promptText: string;
  history: string;
  input: string;
}) {
  const { promptText, history, input } = options;
  const template = buildAdvisorPromptTemplate(promptText);
  const chain = template.pipe(model);
  return chain.stream({ history, input });
}
