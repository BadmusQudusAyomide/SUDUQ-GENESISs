import type { Point, World } from "./world.js";
import type { BeliefId } from "./beliefs.js";

export const STATE = {
  IDLE: "idle",
  WANDERING: "wandering",
  SEEKING_FOOD: "seeking_food",
  EATING: "eating",
  SEEKING_BED: "seeking_bed",
  SLEEPING: "sleeping",
  INTERACTING: "interacting",
  SEEKING_WORK: "seeking_work",
  WORKING: "working",
} as const;

export type State = (typeof STATE)[keyof typeof STATE];

export interface Needs {
  hunger: number;
  energy: number;
}

export interface Personality {
  laziness: number;
  sociability: number;
  messiness: number;
  // -1 (grumpy/cold) to 1 (warm/friendly) — used for relationship compatibility.
  temperament: number;
  // 0 (easily swayed) to 1 (stubborn) — resistance to having beliefs changed.
  skepticism: number;
}

export interface AgentOptions {
  name: string;
  x: number;
  z: number;
  color?: number;
  personality?: Partial<Personality>;
  belief?: BeliefId;
  beliefStrength?: number;
}

// Snapshot of who an agent gets along with best/worst, refreshed periodically
// by the Simulation so the render layer can just read it off the agent.
export interface RelationshipSummary {
  bestName: string;
  bestValue: number;
  worstName: string;
  worstValue: number;
}

const HUNGER_URGENT = 70;
const ENERGY_URGENT = 70;
const ARRIVE_DIST = 0.35;
const MOVE_SPEED = 1.8;
export const INTERACTION_DURATION = 2.5;

// Phase 4 economy: how much food a meal costs, and the work session that
// replenishes the shared supply. Working is an energy-for-food tradeoff —
// it costs energy up front, same as any other need-resolving action costs
// time, and pays out food supply instead of resolving a personal need.
const EAT_AMOUNT = 20;
const FOOD_RESTOCK_THRESHOLD = 45;
const WORK_ENERGY_CAP = 55; // won't volunteer to work if already fairly tired
const WORK_DURATION = 4;
const WORK_OUTPUT = 28;
const WORK_ENERGY_COST = 22;

const PALETTE = [0x7fd8c8, 0xff8a8a, 0xffd166, 0xb28dff, 0x8ec9ff, 0xff9ecb];

let nextId = 1;

export class Agent {
  readonly id: number;
  readonly name: string;
  readonly color: number;
  position: Point;
  target: Point | null = null;
  wanderTarget: Point | null = null;
  facing = 0;
  personality: Personality;
  needs: Needs;
  state: State = STATE.IDLE;
  idleTimer = 0;
  actionTimer = 0;

  // Relationships (Phase 3): who this agent is currently interacting with,
  // how that interaction is trending, and a periodic best/worst snapshot
  // for display. See sim/relationships.ts for how these get set.
  interactingWith: number | null = null;
  lastInteractionOutcome: -1 | 0 | 1 = 0;
  relationshipSummary: RelationshipSummary | null = null;

  // Belief spread (Phase 5): which of the two competing beliefs this agent
  // holds, and how firmly (0..1) — see sim/beliefs.ts for the spread math.
  belief: BeliefId;
  beliefStrength: number;

  constructor({ name, x, z, color, personality, belief, beliefStrength }: AgentOptions) {
    this.id = nextId++;
    this.name = name;
    this.color = color ?? PALETTE[(this.id - 1) % PALETTE.length]!;
    this.position = { x, z };
    this.personality = {
      laziness: 0.5,
      sociability: 0.5,
      messiness: 0.5,
      temperament: 0,
      skepticism: 0.5,
      ...personality,
    };
    this.needs = { hunger: Math.random() * 30, energy: Math.random() * 30 };
    this.belief = belief ?? (Math.random() < 0.5 ? "a" : "b");
    this.beliefStrength = beliefStrength ?? 0.4 + Math.random() * 0.2;
  }

  // "Free" means available to strike up an interaction — not already busy
  // eating, sleeping, seeking something, or mid-conversation.
  isFree(): boolean {
    return this.state === STATE.IDLE || this.state === STATE.WANDERING;
  }

  // Called by Simulation when a proximity check pairs this agent up with
  // another free agent nearby. Interrupts whatever idle/wandering behavior
  // was happening in favor of a brief interaction.
  beginInteraction(partnerId: number, outcome: -1 | 0 | 1): void {
    this.interactingWith = partnerId;
    this.lastInteractionOutcome = outcome;
    this._enter(STATE.INTERACTING);
  }

  update(delta: number, world: World): void {
    const decayBoost = 1 + this.personality.laziness * 0.6;
    this.needs.hunger = Math.min(100, this.needs.hunger + delta * 1.6);
    this.needs.energy = Math.min(100, this.needs.energy + delta * 1.1 * decayBoost);

    switch (this.state) {
      case STATE.IDLE:
        this._decideNextAction(world);
        break;
      case STATE.WANDERING:
        this._wander(delta, world);
        break;
      case STATE.SEEKING_FOOD:
        this._moveToward(this.target, delta, () => {
          // Food is only actually eaten if the house still has supply left —
          // an empty pantry sends them back to idle to reconsider (probably work).
          if (world.consumeFood(EAT_AMOUNT)) {
            this._enter(STATE.EATING);
          } else {
            this._enter(STATE.IDLE);
          }
        });
        break;
      case STATE.EATING:
        this._runTimedAction(delta, 3, () => {
          this.needs.hunger = 0;
          this._enter(STATE.IDLE);
        });
        break;
      case STATE.SEEKING_BED:
        this._moveToward(this.target, delta, () => this._enter(STATE.SLEEPING));
        break;
      case STATE.SLEEPING:
        this._runTimedAction(delta, 5, () => {
          this.needs.energy = 0;
          this._enter(STATE.IDLE);
        });
        break;
      case STATE.INTERACTING:
        this._runTimedAction(delta, INTERACTION_DURATION, () => {
          this.interactingWith = null;
          this._enter(STATE.IDLE);
        });
        break;
      case STATE.SEEKING_WORK:
        this._moveToward(this.target, delta, () => this._enter(STATE.WORKING));
        break;
      case STATE.WORKING:
        this._runTimedAction(delta, WORK_DURATION, () => {
          // Lazier people put in a less productive shift — same trait that
          // makes them tire out faster also makes them worse at replenishing supply.
          world.produceFood(WORK_OUTPUT * (1 - this.personality.laziness * 0.5));
          this.needs.energy = Math.min(100, this.needs.energy + WORK_ENERGY_COST);
          this._enter(STATE.IDLE);
        });
        break;
    }
  }

  private _decideNextAction(world: World): void {
    const hungerUrgent = this.needs.hunger >= HUNGER_URGENT;
    const energyUrgent = this.needs.energy >= ENERGY_URGENT;

    if (hungerUrgent && this.needs.hunger >= this.needs.energy && world.foodSupply > 0) {
      this.target = world.foodSpot;
      this._enter(STATE.SEEKING_FOOD);
      return;
    }
    if (energyUrgent) {
      this.target = world.bedSpot;
      this._enter(STATE.SEEKING_BED);
      return;
    }
    // No food (or nothing urgent enough to override it) — if the house is
    // running low and this agent isn't already fairly tired, go earn some.
    if (world.foodSupply < FOOD_RESTOCK_THRESHOLD && this.needs.energy < WORK_ENERGY_CAP) {
      this.target = world.workSpot;
      this._enter(STATE.SEEKING_WORK);
      return;
    }
    this._enter(STATE.WANDERING);
  }

  private _wander(delta: number, world: World): void {
    if (!this.wanderTarget || this._distanceTo(this.wanderTarget) < ARRIVE_DIST) {
      this.wanderTarget = world.randomFloorPoint();
      this.idleTimer = 0;
    }
    this.idleTimer += delta;
    this._moveTowardPoint(this.wanderTarget, delta * (0.4 + this.personality.sociability * 0.3));

    if (this.needs.hunger >= HUNGER_URGENT || this.needs.energy >= ENERGY_URGENT) {
      this._enter(STATE.IDLE);
      return;
    }
    if (this.idleTimer > 2.5) {
      this._enter(STATE.IDLE);
    }
  }

  private _moveToward(target: Point | null, delta: number, onArrive: () => void): void {
    if (!target) {
      this._enter(STATE.IDLE);
      return;
    }
    const arrived = this._moveTowardPoint(target, delta);
    if (arrived) onArrive();
  }

  private _moveTowardPoint(point: Point, delta: number, speedMul = 1): boolean {
    const dx = point.x - this.position.x;
    const dz = point.z - this.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < ARRIVE_DIST) return true;
    const step = MOVE_SPEED * speedMul * delta;
    const t = Math.min(1, step / dist);
    this.position.x += dx * t;
    this.position.z += dz * t;
    this.facing = Math.atan2(dx, dz);
    return false;
  }

  private _runTimedAction(delta: number, duration: number, onDone: () => void): void {
    this.actionTimer += delta;
    if (this.actionTimer >= duration) {
      this.actionTimer = 0;
      onDone();
    }
  }

  private _distanceTo(point: Point): number {
    return Math.hypot(point.x - this.position.x, point.z - this.position.z);
  }

  private _enter(state: State): void {
    this.state = state;
    this.actionTimer = 0;
  }
}
