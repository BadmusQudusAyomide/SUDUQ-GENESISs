// Pause and fast-forward controls. Rather than touching the simulation loop
// itself, main.ts just reads `.paused`/`.multiplier` off this each frame and
// scales (or zeroes) the delta it hands to Simulation.tick — the sim has no
// idea speed control exists.
export class SpeedControls {
  paused = false;
  multiplier = 1;

  constructor(container: HTMLElement) {
    const el = document.createElement("div");
    el.id = "speed-controls";
    el.innerHTML = `
      <button data-action="pause" title="Pause">⏸</button>
      <button data-action="1" class="active">1x</button>
      <button data-action="2">2x</button>
      <button data-action="4">4x</button>
    `;
    container.appendChild(el);

    el.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest("button");
      const action = button?.dataset["action"];
      if (!action) return;

      if (action === "pause") {
        this.paused = !this.paused;
        button.textContent = this.paused ? "▶" : "⏸";
        return;
      }
      this.multiplier = Number(action);
      el.querySelectorAll("button[data-action]").forEach((b) => {
        if (b === button) return;
        if ((b as HTMLElement).dataset["action"] !== "pause") b.classList.remove("active");
      });
      button.classList.add("active");
    });
  }
}
