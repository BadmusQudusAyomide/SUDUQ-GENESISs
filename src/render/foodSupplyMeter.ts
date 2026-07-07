import type { World } from "../sim/world.js";

// Small always-on meter showing the shared household food supply — the
// Phase 4 economic pressure gauge. Turns red as it gets critically low,
// which is the visible cue that someone needs to go work.
export class FoodSupplyMeter {
  private readonly fillEl: HTMLElement;
  private readonly valueEl: HTMLElement;

  constructor(container: HTMLElement) {
    const meter = document.createElement("div");
    meter.id = "food-supply-meter";
    meter.innerHTML = `
      <div class="food-meter-label">Food Supply <span class="food-meter-value"></span></div>
      <div class="food-meter-track"><div class="food-meter-fill"></div></div>
    `;
    container.appendChild(meter);
    this.fillEl = meter.querySelector(".food-meter-fill")!;
    this.valueEl = meter.querySelector(".food-meter-value")!;
  }

  sync(world: World): void {
    const pct = Math.max(0, Math.min(100, world.foodSupply));
    this.fillEl.style.width = `${pct}%`;
    this.fillEl.classList.toggle("low", pct < 25);
    this.valueEl.textContent = `${Math.round(pct)}%`;
  }
}
