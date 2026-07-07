import { World } from "./world.js";
import { Agent, type Needs, type Personality, type State } from "./agent.js";
import { RelationshipMap, compatibility } from "./relationships.js";
import { BELIEF_NAMES, CONVERT_STRENGTH, FLIP_THRESHOLD, persuasionPush, reinforcement, trustFactor, type BeliefId } from "./beliefs.js";

// How often (seconds) we sample belief counts for the history chart, and
// how many samples we keep — old ones just fall off the front.
const BELIEF_SAMPLE_INTERVAL = 2;
const BELIEF_HISTORY_MAX = 180;

export interface BeliefSample {
  t: number;
  a: number;
  b: number;
}

// Plain-data snapshot of everything needed to resume the simulation later —
// see Simulation.toJSON()/loadSnapshot().
export interface SimulationSnapshot {
  time: number;
  foodSupply: number;
  relationships: [string, number][];
  agents: {
    id: number;
    x: number;
    z: number;
    personality: Personality;
    needs: Needs;
    state: State;
    belief: BeliefId;
    beliefStrength: number;
  }[];
}

// How close two people need to be to strike up an interaction.
const INTERACTION_RADIUS = 1.4;
// How often (in seconds) we scan for new interactions — no need to check
// every single frame, a few times a second is plenty to feel responsive.
const INTERACTION_CHECK_INTERVAL = 0.35;
// Once a pair interacts, they won't trigger another interaction for a while,
// even if they're still standing right next to each other.
const INTERACTION_COOLDOWN = 10;
// Baseline relationship shift on a "perfectly compatible" interaction, and
// how much random noise gets mixed in so outcomes aren't fully predictable.
const BASE_SHIFT = 8;
const RANDOM_SPREAD = 6;
// Only surface a relationship in the label/summary once it's this far from neutral.
const NOTABLE_THRESHOLD = 10;

export class Simulation {
  readonly world = new World();
  readonly relationships = new RelationshipMap();
  readonly agents: Agent[] = [
    new Agent({
      name: "Wren",
      x: -1.5,
      z: 2,
      personality: { laziness: 0.3, sociability: 0.7, messiness: 0.4, temperament: 0.6, skepticism: 0.4 },
      belief: "a",
    }),
    new Agent({
      name: "Bram",
      x: 1.8,
      z: 2.2,
      personality: { laziness: 0.8, sociability: 0.2, messiness: 0.7, temperament: -0.4, skepticism: 0.8 },
      belief: "b",
    }),
    new Agent({
      name: "Sable",
      x: -2,
      z: -0.5,
      personality: { laziness: 0.2, sociability: 0.9, messiness: 0.6, temperament: 0.8, skepticism: 0.2 },
      belief: "a",
    }),
    new Agent({
      name: "Otto",
      x: 2,
      z: -0.2,
      personality: { laziness: 0.5, sociability: 0.5, messiness: 0.2, temperament: 0, skepticism: 0.6 },
      belief: "b",
    }),
  ];

  // Running simulation clock, used for interaction cooldowns.
  private time = 0;
  private interactionCheckTimer = 0;
  // Starts "already due" so the chart has a first data point immediately.
  private beliefSampleTimer = BELIEF_SAMPLE_INTERVAL;
  readonly beliefHistory: BeliefSample[] = [];

  tick(delta: number): void {
    this.time += delta;

    for (const agent of this.agents) {
      agent.update(delta, this.world);
    }

    this.interactionCheckTimer += delta;
    if (this.interactionCheckTimer >= INTERACTION_CHECK_INTERVAL) {
      this.interactionCheckTimer = 0;
      this._checkInteractions();
      this._refreshRelationshipSummaries();
    }

    this.beliefSampleTimer += delta;
    if (this.beliefSampleTimer >= BELIEF_SAMPLE_INTERVAL) {
      this.beliefSampleTimer = 0;
      this._sampleBeliefHistory();
    }
  }

  private _sampleBeliefHistory(): void {
    let a = 0;
    let b = 0;
    for (const agent of this.agents) {
      if (agent.belief === "a") a++;
      else b++;
    }
    this.beliefHistory.push({ t: this.time, a, b });
    if (this.beliefHistory.length > BELIEF_HISTORY_MAX) this.beliefHistory.shift();
  }

  // Save/load (Phase 7): a plain-data snapshot of the whole simulation.
  // Agents are matched back up by id and mutated in place on load rather
  // than reconstructed, so existing render objects (which hold references
  // to the live Agent instances) keep working without any extra wiring.
  toJSON(): SimulationSnapshot {
    return {
      time: this.time,
      foodSupply: this.world.foodSupply,
      relationships: this.relationships.serialize(),
      agents: this.agents.map((agent) => ({
        id: agent.id,
        x: agent.position.x,
        z: agent.position.z,
        personality: agent.personality,
        needs: agent.needs,
        state: agent.state,
        belief: agent.belief,
        beliefStrength: agent.beliefStrength,
      })),
    };
  }

  loadSnapshot(snapshot: SimulationSnapshot): void {
    this.time = snapshot.time;
    this.world.foodSupply = snapshot.foodSupply;
    this.relationships.loadEntries(snapshot.relationships);
    this.beliefHistory.length = 0;
    this.beliefSampleTimer = BELIEF_SAMPLE_INTERVAL;

    for (const saved of snapshot.agents) {
      const agent = this.agents.find((a) => a.id === saved.id);
      if (!agent) continue;
      agent.position = { x: saved.x, z: saved.z };
      agent.personality = { ...saved.personality };
      agent.needs = { ...saved.needs };
      agent.state = saved.state;
      agent.belief = saved.belief;
      agent.beliefStrength = saved.beliefStrength;
      agent.target = null;
      agent.wanderTarget = null;
      agent.interactingWith = null;
      agent.actionTimer = 0;
    }
  }

  // Scans every pair of agents (cheap at this population size) looking for
  // people who are close together, both free, and not on cooldown — then
  // starts a brief interaction between them.
  private _checkInteractions(): void {
    for (let i = 0; i < this.agents.length; i++) {
      for (let j = i + 1; j < this.agents.length; j++) {
        const a = this.agents[i]!;
        const b = this.agents[j]!;

        if (!a.isFree() || !b.isFree()) continue;
        if (!this.relationships.canInteract(a.id, b.id, this.time, INTERACTION_COOLDOWN)) continue;

        const dist = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
        if (dist > INTERACTION_RADIUS) continue;

        this._runInteraction(a, b);
      }
    }
  }

  private _runInteraction(a: Agent, b: Agent): void {
    const compat = compatibility(a.personality, b.personality); // -1..1
    const delta = compat * BASE_SHIFT + (Math.random() - 0.5) * RANDOM_SPREAD;
    const { previous, next } = this.relationships.adjust(a.id, b.id, delta);
    this.relationships.markInteracted(a.id, b.id, this.time);

    const outcome: -1 | 0 | 1 = delta > 1.5 ? 1 : delta < -1.5 ? -1 : 0;
    a.beginInteraction(b.id, outcome);
    b.beginInteraction(a.id, outcome);

    this._logThresholdCrossing(a, b, previous, next);
    // Existing trust going into the conversation is what carries the idea —
    // the relationship value from before this round's own nudge above.
    this._applyBeliefInteraction(a, b, previous);
  }

  // Phase 5: beliefs spread (or resist spreading) along the same
  // interactions relationships already use. See sim/beliefs.ts for the math.
  private _applyBeliefInteraction(a: Agent, b: Agent, relationshipValue: number): void {
    const trust = trustFactor(relationshipValue);

    if (a.belief === b.belief) {
      const boost = reinforcement(trust, (a.personality.skepticism + b.personality.skepticism) / 2);
      a.beliefStrength = Math.min(1, a.beliefStrength + boost);
      b.beliefStrength = Math.min(1, b.beliefStrength + boost);
      return;
    }

    const pushOnA = persuasionPush(b.beliefStrength, a.personality.skepticism, trust);
    const pushOnB = persuasionPush(a.beliefStrength, b.personality.skepticism, trust);
    a.beliefStrength = Math.max(0, a.beliefStrength - pushOnA);
    b.beliefStrength = Math.max(0, b.beliefStrength - pushOnB);

    if (a.beliefStrength <= FLIP_THRESHOLD) {
      a.belief = b.belief;
      a.beliefStrength = CONVERT_STRENGTH;
      console.log(`${a.name} has converted to ${BELIEF_NAMES[a.belief]}.`);
    }
    if (b.beliefStrength <= FLIP_THRESHOLD) {
      b.belief = a.belief;
      b.beliefStrength = CONVERT_STRENGTH;
      console.log(`${b.name} has converted to ${BELIEF_NAMES[b.belief]}.`);
    }
  }

  private _logThresholdCrossing(a: Agent, b: Agent, previous: number, next: number): void {
    if (previous < 50 && next >= 50) {
      console.log(`${a.name} and ${b.name} have become close friends (${next}).`);
    } else if (previous > -50 && next <= -50) {
      console.log(`${a.name} and ${b.name} have become rivals (${next}).`);
    } else if (previous >= 50 && next < 50) {
      console.log(`${a.name} and ${b.name} are no longer close friends (${next}).`);
    } else if (previous <= -50 && next > -50) {
      console.log(`${a.name} and ${b.name} are no longer rivals (${next}).`);
    }
  }

  // For each agent, finds their best and worst relationship among everyone
  // else, so the render layer can show it without touching the RelationshipMap.
  private _refreshRelationshipSummaries(): void {
    for (const agent of this.agents) {
      let best: { name: string; value: number } | null = null;
      let worst: { name: string; value: number } | null = null;

      for (const other of this.agents) {
        if (other.id === agent.id) continue;
        const value = this.relationships.get(agent.id, other.id);
        if (!best || value > best.value) best = { name: other.name, value };
        if (!worst || value < worst.value) worst = { name: other.name, value };
      }

      const hasNotableRelationship =
        best && worst && (Math.abs(best.value) >= NOTABLE_THRESHOLD || Math.abs(worst.value) >= NOTABLE_THRESHOLD);

      agent.relationshipSummary = hasNotableRelationship
        ? { bestName: best!.name, bestValue: best!.value, worstName: worst!.name, worstValue: worst!.value }
        : null;
    }
  }
}
