// Two competing, deliberately abstract beliefs an agent can hold — swap
// these names for something thematic later without touching the spread logic.
export type BeliefId = "a" | "b";
export const BELIEF_NAMES: Record<BeliefId, string> = { a: "Belief A", b: "Belief B" };

const REINFORCE_RATE = 0.05;
const PERSUASION_RATE = 0.16;
export const FLIP_THRESHOLD = 0.15;
export const CONVERT_STRENGTH = 0.3;

// How much trust flows through an interaction, derived from the existing
// relationship value (-100..100). Trusted friends are far more persuasive
// than strangers; rivals barely move each other at all.
export function trustFactor(relationshipValue: number): number {
  return Math.max(0, Math.min(1, 0.5 + relationshipValue / 200));
}

// How hard `persuaderStrength`'s conviction pushes against a target who has
// the given skepticism (0..1, higher = harder to sway).
export function persuasionPush(persuaderStrength: number, targetSkepticism: number, trust: number): number {
  return persuaderStrength * (1 - targetSkepticism) * trust * PERSUASION_RATE;
}

// Same-belief pairs reinforce each other's conviction a little (an echo
// chamber effect) — dampened by how skeptical they both are on average.
export function reinforcement(trust: number, avgSkepticism: number): number {
  return REINFORCE_RATE * trust * (1 - avgSkepticism);
}
