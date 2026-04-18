// lib/chat/phases.ts

export enum PhaseIndex {
  Phase1Brand = 0,
  Phase2Audience = 1,
  PhaseComplete = -1, // All phases complete
  // Phase3Messaging = 2, etc.
}

export const phaseConfig = {
  [PhaseIndex.Phase1Brand]: {
    name: "Phase 1 – Brand Basics",
    completeMarker: "---PHASE-COMPLETE---",
  },
  [PhaseIndex.Phase2Audience]: {
    name: "Phase 2 – Target Audience",
    completeMarker: "---PHASE-COMPLETE---",
  },
  [PhaseIndex.PhaseComplete]: {
    name: "All Phases Complete",
    completeMarker: "", // No marker needed - this is the final state
  },
  // [PhaseIndex.Phase3Messaging]: { ... }
} as const;

export function getNextPhase(current: PhaseIndex): PhaseIndex | null {
  switch (current) {
    case PhaseIndex.Phase1Brand:
      return PhaseIndex.Phase2Audience;
    case PhaseIndex.Phase2Audience:
      // All phases complete - advance to PhaseComplete
      return PhaseIndex.PhaseComplete;
    default:
      return null;
  }
}

