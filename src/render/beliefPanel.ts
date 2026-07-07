import type { Agent } from "../sim/agent.js";
import { BELIEF_NAMES, type BeliefId } from "../sim/beliefs.js";
import { BELIEF_COLOR } from "./beliefColors.js";

// Live population-wide snapshot of belief spread — a stacked proportion bar
// plus counts, so the "is an idea taking over?" question is answerable at a
// glance instead of by reading individual belts around the room.
export class BeliefPanel {
  private readonly barEl: HTMLElement;
  private readonly countsEl: HTMLElement;

  constructor(container: HTMLElement) {
    const panel = document.createElement("div");
    panel.id = "belief-panel";
    panel.innerHTML = `
      <div class="belief-panel-title">Beliefs</div>
      <div class="belief-bar"></div>
      <div class="belief-counts"></div>
    `;
    container.appendChild(panel);
    this.barEl = panel.querySelector(".belief-bar")!;
    this.countsEl = panel.querySelector(".belief-counts")!;
  }

  sync(agents: Agent[]): void {
    const counts: Record<BeliefId, number> = { a: 0, b: 0 };
    for (const agent of agents) counts[agent.belief]++;

    const total = agents.length;
    this.barEl.innerHTML = (Object.keys(counts) as BeliefId[])
      .filter((id) => counts[id] > 0)
      .map((id) => `<div class="belief-segment" style="width:${(counts[id] / total) * 100}%;background:${BELIEF_COLOR[id]}"></div>`)
      .join("");

    this.countsEl.innerHTML = (Object.keys(counts) as BeliefId[])
      .map(
        (id) =>
          `<span class="belief-count"><span class="belief-dot" style="background:${BELIEF_COLOR[id]}"></span>${BELIEF_NAMES[id]} ${counts[id]}</span>`
      )
      .join("");
  }
}
