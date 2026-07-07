import type { Agent } from "../sim/agent.js";
import { BELIEF_NAMES } from "../sim/beliefs.js";
import type { RelationshipMap } from "../sim/relationships.js";

// Full-precision debug panel for whichever agent the mouse is currently
// hovering over in the 3D scene — everything the compact floating label
// rounds off or omits (exact numbers, every trait, every relationship).
export class DebugOverlay {
  private readonly el: HTMLElement;

  constructor(container: HTMLElement) {
    this.el = document.createElement("div");
    this.el.id = "debug-overlay";
    container.appendChild(this.el);
  }

  sync(hovered: Agent | null, agents: Agent[], relationships: RelationshipMap): void {
    if (!hovered) {
      this.el.classList.remove("visible");
      return;
    }
    this.el.classList.add("visible");

    const p = hovered.personality;
    const relRows = agents
      .filter((other) => other.id !== hovered.id)
      .map((other) => `<div class="debug-row"><span>${other.name}</span><span>${relationships.get(hovered.id, other.id)}</span></div>`)
      .join("");

    this.el.innerHTML = `
      <div class="debug-title">${hovered.name} <span style="opacity:.5">#${hovered.id}</span></div>
      <div class="debug-row"><span>State</span><span>${hovered.state}</span></div>
      <div class="debug-row"><span>Hunger</span><span>${hovered.needs.hunger.toFixed(1)}</span></div>
      <div class="debug-row"><span>Energy</span><span>${hovered.needs.energy.toFixed(1)}</span></div>
      <div class="debug-section">Personality</div>
      <div class="debug-row"><span>Laziness</span><span>${p.laziness.toFixed(2)}</span></div>
      <div class="debug-row"><span>Sociability</span><span>${p.sociability.toFixed(2)}</span></div>
      <div class="debug-row"><span>Messiness</span><span>${p.messiness.toFixed(2)}</span></div>
      <div class="debug-row"><span>Temperament</span><span>${p.temperament.toFixed(2)}</span></div>
      <div class="debug-row"><span>Skepticism</span><span>${p.skepticism.toFixed(2)}</span></div>
      <div class="debug-section">Belief</div>
      <div class="debug-row"><span>${BELIEF_NAMES[hovered.belief]}</span><span>${Math.round(hovered.beliefStrength * 100)}%</span></div>
      <div class="debug-section">Relationships</div>
      ${relRows}
    `;
  }
}
