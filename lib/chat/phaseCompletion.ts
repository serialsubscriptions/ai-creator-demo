// lib/chat/phaseCompletion.ts

import { PhaseIndex, phaseConfig } from "./phases";

export function didCompleteCurrentPhase(
  phase: PhaseIndex,
  assistantText: string,
): boolean {
  const cfg = phaseConfig[phase];
  if (!cfg) return false;
  return assistantText.includes(cfg.completeMarker);
}

/**
 * Removes all phase completion markers from text before sending to frontend
 * Matches pattern: ---PHASE-COMPLETE---
 */
export function stripPhaseCompletionMarkers(text: string): string {
  // Match ---PHASE-COMPLETE--- and remove it with any surrounding whitespace/newlines
  return text.replace(/\s*---PHASE-COMPLETE---\s*/g, '');
}

