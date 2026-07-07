import type { BeliefSample } from "../sim/simulation.js";
import { BELIEF_NAMES } from "../sim/beliefs.js";
import { BELIEF_COLOR } from "./beliefColors.js";

const WIDTH = 196;
const HEIGHT = 90;

// Part-to-whole over time, two series summing to the population — the
// textbook case for a 100%-stacked area chart. Fills are a ~10% wash per
// the mark spec; the A/B boundary gets a thin surface-color divider (the
// "surface gap" that separates touching segments) rather than a data-colored
// stroke, so the two washes don't need to fight each other for edge contrast.
export class BeliefHistoryChart {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly legendEl: HTMLElement;

  constructor(container: HTMLElement) {
    const panel = document.createElement("div");
    panel.id = "belief-history-panel";
    panel.innerHTML = `
      <div class="panel-title">Belief Over Time</div>
      <canvas></canvas>
      <div class="belief-counts belief-history-legend"></div>
    `;
    container.appendChild(panel);

    this.canvas = panel.querySelector("canvas")!;
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.canvas.style.height = `${HEIGHT}px`;
    this.ctx = this.canvas.getContext("2d")!;
    this.legendEl = panel.querySelector(".belief-history-legend")!;
  }

  sync(history: BeliefSample[]): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    if (history.length === 0) return;

    const shares = history.map((s) => {
      const total = s.a + s.b || 1;
      return s.a / total;
    });
    const stepX = history.length > 1 ? WIDTH / (history.length - 1) : 0;
    const xAt = (i: number) => (history.length > 1 ? i * stepX : WIDTH / 2);
    const boundaryYAt = (share: number) => HEIGHT * (1 - share);

    // Belief A: baseline up to the boundary.
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT);
    shares.forEach((share, i) => ctx.lineTo(xAt(i), boundaryYAt(share)));
    ctx.lineTo(xAt(shares.length - 1), HEIGHT);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(BELIEF_COLOR.a, 0.22);
    ctx.fill();

    // Belief B: boundary up to the top.
    ctx.beginPath();
    ctx.moveTo(0, 0);
    shares.forEach((share, i) => ctx.lineTo(xAt(i), boundaryYAt(share)));
    ctx.lineTo(xAt(shares.length - 1), 0);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(BELIEF_COLOR.b, 0.22);
    ctx.fill();

    // Surface-gap divider along the A/B boundary itself.
    ctx.beginPath();
    shares.forEach((share, i) => {
      const x = xAt(i);
      const y = boundaryYAt(share);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = "rgba(15, 17, 24, 0.9)";
    ctx.lineWidth = 2;
    ctx.stroke();

    const latest = shares[shares.length - 1]!;
    this.legendEl.innerHTML = `
      <span class="belief-count"><span class="belief-dot" style="background:${BELIEF_COLOR.a}"></span>${BELIEF_NAMES.a} ${Math.round(latest * 100)}%</span>
      <span class="belief-count"><span class="belief-dot" style="background:${BELIEF_COLOR.b}"></span>${BELIEF_NAMES.b} ${Math.round((1 - latest) * 100)}%</span>
    `;
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
