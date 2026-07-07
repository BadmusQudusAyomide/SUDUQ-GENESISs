import type { Personality } from "./agent.js";

// How well two personalities get along, from -1 (clash) to 1 (click).
// Closer sociability and temperament means higher compatibility; big gaps
// in either trait pull it down. This is the only place personality traits
// feed into relationships, so tweak the weighting here if it feels off.
export function compatibility(a: Personality, b: Personality): number {
  const sociabilityGap = Math.abs(a.sociability - b.sociability); // 0..1
  const temperamentGap = Math.abs(a.temperament - b.temperament) / 2; // 0..1 (temperament is -1..1)
  const totalGap = sociabilityGap + temperamentGap; // 0 (identical) .. 2 (opposite)
  return 1 - totalGap;
}

// Tracks a -100..100 relationship value for every pair of agents, keyed by
// their sorted ids. Pairs are never pre-populated: an unseen pair simply
// reads back as 0, which is equivalent to "starting at 0 for all pairs"
// without needing to know the full agent list up front.
export class RelationshipMap {
  private values = new Map<string, number>();
  private lastInteractionAt = new Map<string, number>();

  private key(idA: number, idB: number): string {
    return idA < idB ? `${idA}:${idB}` : `${idB}:${idA}`;
  }

  get(idA: number, idB: number): number {
    return this.values.get(this.key(idA, idB)) ?? 0;
  }

  // Nudges the relationship by `delta`, clamped to [-100, 100] and rounded
  // to a whole number (fractional relationship points aren't meaningful).
  // Returns before/after so callers can detect crossing into friend/rival territory.
  adjust(idA: number, idB: number, delta: number): { previous: number; next: number } {
    const k = this.key(idA, idB);
    const previous = this.values.get(k) ?? 0;
    const next = Math.max(-100, Math.min(100, Math.round(previous + delta)));
    this.values.set(k, next);
    return { previous, next };
  }

  // A pair that just interacted (or is on cooldown) shouldn't immediately
  // re-trigger every time the periodic proximity check runs while they
  // happen to linger near each other.
  canInteract(idA: number, idB: number, now: number, cooldownSeconds: number): boolean {
    const last = this.lastInteractionAt.get(this.key(idA, idB));
    return last === undefined || now - last >= cooldownSeconds;
  }

  markInteracted(idA: number, idB: number, now: number): void {
    this.lastInteractionAt.set(this.key(idA, idB), now);
  }

  // For save/load — cooldowns aren't persisted, only the relationship
  // values themselves (everyone's just free to interact again after a load).
  serialize(): [string, number][] {
    return [...this.values.entries()];
  }

  loadEntries(entries: [string, number][]): void {
    this.values = new Map(entries);
    this.lastInteractionAt.clear();
  }
}
