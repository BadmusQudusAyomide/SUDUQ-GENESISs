import type { Agent } from "../sim/agent.js";
import type { World } from "../sim/world.js";

// Cheapest possible dashboard element: population + population-wide averages.
// No chart needed here — a couple of numbers is a stat-tile job, not a plot.
export class StatsPanel {
  private readonly el: HTMLElement;

  constructor(container: HTMLElement) {
    this.el = document.createElement("div");
    this.el.id = "stats-panel";
    container.appendChild(this.el);
  }

  sync(agents: Agent[], world: World): void {
    const avgHunger = agents.reduce((sum, a) => sum + a.needs.hunger, 0) / agents.length;
    const avgEnergy = agents.reduce((sum, a) => sum + a.needs.energy, 0) / agents.length;

    this.el.innerHTML = `
      Population: ${agents.length}<br>
      Avg hunger: ${Math.round(avgHunger)}% · Avg energy: ${Math.round(avgEnergy)}%<br>
      Food supply: ${Math.round(world.foodSupply)}%
    `;
  }
}
