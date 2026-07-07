import type { Agent } from "../sim/agent.js";
import type { RelationshipMap } from "../sim/relationships.js";

const FRIEND_THRESHOLD = 50;
const RIVAL_THRESHOLD = -50;

// A small always-on overlay listing every pair's current relationship value,
// so you can watch the whole social graph evolve at a glance instead of
// reading one floating label at a time.
export class RelationshipsPanel {
  private readonly listEl: HTMLElement;

  constructor(container: HTMLElement) {
    const panel = document.createElement("div");
    panel.id = "relationships-panel";
    panel.innerHTML = `
      <div class="rel-panel-title">Relationships</div>
      <div class="rel-panel-list"></div>
    `;
    container.appendChild(panel);
    this.listEl = panel.querySelector(".rel-panel-list")!;
  }

  sync(agents: Agent[], relationships: RelationshipMap): void {
    const rows: { a: Agent; b: Agent; value: number }[] = [];
    for (let i = 0; i < agents.length; i++) {
      for (let j = i + 1; j < agents.length; j++) {
        const a = agents[i]!;
        const b = agents[j]!;
        rows.push({ a, b, value: relationships.get(a.id, b.id) });
      }
    }

    // Most notable relationships (furthest from neutral, either direction) float to the top.
    rows.sort((r1, r2) => Math.abs(r2.value) - Math.abs(r1.value));

    this.listEl.innerHTML = rows
      .map(({ a, b, value }) => {
        const tone = value >= FRIEND_THRESHOLD ? "friend" : value <= RIVAL_THRESHOLD ? "rival" : "neutral";
        const sign = value > 0 ? "+" : "";
        return `
          <div class="rel-row rel-${tone}">
            <span class="rel-names">${a.name} ↔ ${b.name}</span>
            <span class="rel-value">${sign}${value}</span>
          </div>
        `;
      })
      .join("");
  }
}
