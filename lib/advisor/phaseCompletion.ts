// lib/advisor/phaseCompletion.ts
// Phase completion detection for advisor chat.

export const ADVISOR_COMPLETE_MARKER = "===PHASE-COMPLETE===";

export function didCompleteAdvisorPhase(assistantText: string): boolean {
  return assistantText.includes(ADVISOR_COMPLETE_MARKER);
}
