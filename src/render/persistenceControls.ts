import type { Simulation } from "../sim/simulation.js";
import { hasSavedSnapshot, loadSnapshot, saveSnapshot } from "./persistence.js";

// Manual checkpoint controls. main.ts already autosaves continuously and
// resumes from that autosave on startup — these buttons are for a deliberate
// checkpoint: Save to mark "this is a good state," Load to snap back to it
// (e.g. after watching an experiment go somewhere you don't want to keep).
export class PersistenceControls {
  private readonly statusEl: HTMLElement;

  constructor(container: HTMLElement, simulation: Simulation) {
    const el = document.createElement("div");
    el.id = "persistence-controls";
    el.innerHTML = `
      <button data-action="save">Save</button>
      <button data-action="load">Load</button>
      <span class="persistence-status"></span>
    `;
    container.appendChild(el);
    this.statusEl = el.querySelector(".persistence-status")!;
    this.statusEl.textContent = hasSavedSnapshot() ? "autosaved" : "no save yet";

    el.addEventListener("click", (event) => {
      const action = (event.target as HTMLElement).closest("button")?.dataset["action"];
      if (action === "save") {
        saveSnapshot(simulation);
        this.statusEl.textContent = `saved ${new Date().toLocaleTimeString()}`;
      }
      if (action === "load") {
        const found = loadSnapshot(simulation);
        this.statusEl.textContent = found ? `loaded ${new Date().toLocaleTimeString()}` : "no save found";
      }
    });
  }
}
