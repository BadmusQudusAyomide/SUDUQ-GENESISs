import type { Agent } from "../sim/agent.js";
import type { RelationshipMap } from "../sim/relationships.js";

const WIDTH = 196;
const HEIGHT = 160;
const NODE_RADIUS = 9;

// Diverging job (polarity around neutral 0), same hexes already validated
// and shipping in the text relationships panel — kept identical on purpose
// so a friendship reads the same color everywhere in the UI.
const FRIEND_COLOR = "127, 224, 192"; // #7fe0c0 as rgb triplet for alpha blending
const RIVAL_COLOR = "255, 138, 138"; // #ff8a8a
const NEUTRAL_COLOR = "154, 164, 184"; // #9aa4b8

// A small fixed circular node-link layout — with only 4 (soon a few more)
// people, a force layout would be overkill; positions just need to be
// stable frame to frame so edges don't jitter.
export class NetworkPanel {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(container: HTMLElement) {
    const panel = document.createElement("div");
    panel.id = "network-panel";
    panel.innerHTML = `<div class="panel-title">Social Network</div><canvas></canvas>`;
    container.appendChild(panel);

    this.canvas = panel.querySelector("canvas")!;
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.canvas.style.height = `${HEIGHT}px`;
    this.ctx = this.canvas.getContext("2d")!;
  }

  sync(agents: Agent[], relationships: RelationshipMap): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    const cx = WIDTH / 2;
    const cy = HEIGHT / 2;
    const layoutRadius = Math.min(WIDTH, HEIGHT) / 2 - NODE_RADIUS - 14;
    const positions = agents.map((_, i) => {
      const angle = (i / agents.length) * Math.PI * 2 - Math.PI / 2;
      return { x: cx + Math.cos(angle) * layoutRadius, y: cy + Math.sin(angle) * layoutRadius };
    });

    // Edges first, so nodes + labels draw on top of the lines they connect.
    for (let i = 0; i < agents.length; i++) {
      for (let j = i + 1; j < agents.length; j++) {
        const value = relationships.get(agents[i]!.id, agents[j]!.id);
        const p1 = positions[i]!;
        const p2 = positions[j]!;

        const magnitude = Math.abs(value) / 100;
        const rgb = value > 0 ? FRIEND_COLOR : value < 0 ? RIVAL_COLOR : NEUTRAL_COLOR;
        const opacity = value === 0 ? 0.08 : 0.15 + magnitude * 0.65;

        ctx.strokeStyle = `rgba(${rgb}, ${opacity})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }

    // Nodes: each person's own identity color, with a surface-color ring so
    // overlapping edges don't visually fuse into the dot.
    agents.forEach((agent, i) => {
      const p = positions[i]!;

      ctx.beginPath();
      ctx.arc(p.x, p.y, NODE_RADIUS + 2, 0, Math.PI * 2);
      ctx.fillStyle = "#0f1118";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, p.y, NODE_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = `#${agent.color.toString(16).padStart(6, "0")}`;
      ctx.fill();

      // Direct label — with arbitrary node positions, color-matching alone
      // isn't reliable, so every node gets its name.
      ctx.fillStyle = "#e6e9f0";
      ctx.font = "10px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(agent.name, p.x, p.y + NODE_RADIUS + 12);
    });
  }
}
