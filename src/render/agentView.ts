import * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { Agent, STATE, type State } from "../sim/agent.js";
import { BELIEF_NAMES } from "../sim/beliefs.js";
import { BELIEF_COLOR } from "./beliefColors.js";

const STATE_COLOR: Record<State, string> = {
  [STATE.IDLE]: "#9aa4b8",
  [STATE.WANDERING]: "#9aa4b8",
  [STATE.SEEKING_FOOD]: "#ffb454",
  [STATE.EATING]: "#ff8a3d",
  [STATE.SEEKING_BED]: "#6ea8ff",
  [STATE.SLEEPING]: "#5c7ce0",
  [STATE.INTERACTING]: "#ffe08a",
  [STATE.SEEKING_WORK]: "#8bd17c",
  [STATE.WORKING]: "#4fae5a",
};

// Shown above an interacting pair's heads for the duration of the interaction.
const OUTCOME_ICON: Record<-1 | 0 | 1, string> = {
  1: "\u{1F49B}", // yellow heart — went well
  0: "➖", // neutral dash — no strong effect
  [-1]: "⚡", // lightning bolt — friction
};

const BODY_HEIGHT = 1.1;

export class AgentView {
  private readonly agent: Agent;
  private readonly body: THREE.Mesh<THREE.CapsuleGeometry, THREE.MeshStandardMaterial>;
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly belt: THREE.Mesh<THREE.TorusGeometry, THREE.MeshStandardMaterial>;
  private readonly glow: THREE.PointLight;
  private readonly stateEl: HTMLElement;
  private readonly iconEl: HTMLElement;
  private readonly relEl: HTMLElement;
  private readonly beliefEl: HTMLElement;
  private readonly hungerBar: HTMLElement;
  private readonly energyBar: HTMLElement;

  // Exposed for raycasting (debug hover) in main.ts.
  get mesh(): THREE.Object3D {
    return this.body;
  }

  constructor(agent: Agent, scene: THREE.Scene) {
    this.agent = agent;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: agent.color,
      roughness: 0.5,
      metalness: 0.05,
    });
    this.body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, BODY_HEIGHT - 0.56, 4, 12), bodyMat);
    this.body.castShadow = true;
    this.body.position.y = BODY_HEIGHT / 2;
    this.body.userData["agentId"] = agent.id; // lets raycasting (debug hover) map a hit back to its Agent
    scene.add(this.body);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x9aa4b8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 24), ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.02;
    scene.add(this.ring);

    // A waist-height belt showing belief: which color, and how solid/faint
    // it looks depending on how firmly the belief is held.
    const beltMat = new THREE.MeshStandardMaterial({
      color: BELIEF_COLOR[agent.belief],
      roughness: 0.4,
      transparent: true,
      opacity: 0.5,
    });
    this.belt = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 8, 24), beltMat);
    this.belt.rotation.x = Math.PI / 2;
    this.belt.position.y = BODY_HEIGHT * 0.55;
    this.body.add(this.belt);

    this.glow = new THREE.PointLight(0xffffff, 0, 2.5);
    this.glow.position.y = BODY_HEIGHT;
    this.body.add(this.glow);

    const el = document.createElement("div");
    el.className = "agent-label";
    el.innerHTML = `
      <div class="agent-name">${agent.name}</div>
      <div class="agent-icon"></div>
      <div class="agent-state"></div>
      <div class="agent-rel"></div>
      <div class="agent-belief"></div>
      <div class="bar-track"><div class="bar-fill hunger"></div></div>
      <div class="bar-track"><div class="bar-fill energy"></div></div>
    `;
    this.stateEl = el.querySelector(".agent-state")!;
    this.iconEl = el.querySelector(".agent-icon")!;
    this.relEl = el.querySelector(".agent-rel")!;
    this.beliefEl = el.querySelector(".agent-belief")!;
    this.hungerBar = el.querySelector(".hunger")!;
    this.energyBar = el.querySelector(".energy")!;

    const label = new CSS2DObject(el);
    label.position.set(0, BODY_HEIGHT + 0.55, 0);
    this.body.add(label);
  }

  sync(): void {
    const { position, facing, state, needs, relationshipSummary, belief, beliefStrength } = this.agent;
    this.body.position.x = position.x;
    this.body.position.z = position.z;
    this.body.rotation.y = facing;
    this.ring.position.x = position.x;
    this.ring.position.z = position.z;

    const color = STATE_COLOR[state];
    this.ring.material.color.set(color);
    this.glow.color.set(color);
    this.glow.intensity = state === STATE.EATING || state === STATE.SLEEPING ? 0.8 : 0;

    this.belt.material.color.set(BELIEF_COLOR[belief]);
    this.belt.material.opacity = 0.35 + beliefStrength * 0.65;

    this.stateEl.textContent = state.replace("_", " ");
    this.iconEl.textContent = state === STATE.INTERACTING ? OUTCOME_ICON[this.agent.lastInteractionOutcome] : "";
    this.relEl.textContent = relationshipSummary
      ? `♥ ${relationshipSummary.bestName} (${relationshipSummary.bestValue}) · ⚡ ${relationshipSummary.worstName} (${relationshipSummary.worstValue})`
      : "";
    this.beliefEl.textContent = `${BELIEF_NAMES[belief]} ${Math.round(beliefStrength * 100)}%`;
    this.hungerBar.style.width = `${Math.min(100, needs.hunger)}%`;
    this.energyBar.style.width = `${Math.min(100, needs.energy)}%`;
  }
}
