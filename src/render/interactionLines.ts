import * as THREE from "three";
import { Agent, STATE } from "../sim/agent.js";

const LINE_HEIGHT = 0.9;

// Draws a brief glowing line between any two people currently mid-interaction.
// Lines are created lazily per pair and cleaned up the moment either person
// leaves the "interacting" state, so there's nothing to manage for the
// common case of no one talking to anyone.
export class InteractionLines {
  private readonly scene: THREE.Scene;
  private readonly lines = new Map<string, THREE.Line>();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  sync(agents: Agent[]): void {
    const activePairs = new Set<string>();

    for (const agent of agents) {
      if (agent.state !== STATE.INTERACTING || agent.interactingWith === null) continue;
      const partner = agents.find((other) => other.id === agent.interactingWith);
      if (!partner) continue;

      // Only draw each pair once, regardless of which side we hit first.
      const key = agent.id < partner.id ? `${agent.id}:${partner.id}` : `${partner.id}:${agent.id}`;
      if (activePairs.has(key)) continue;
      activePairs.add(key);

      const line = this.lines.get(key) ?? this._createLine(key);
      const positions = line.geometry.attributes.position as THREE.BufferAttribute;
      positions.setXYZ(0, agent.position.x, LINE_HEIGHT, agent.position.z);
      positions.setXYZ(1, partner.position.x, LINE_HEIGHT, partner.position.z);
      positions.needsUpdate = true;
    }

    // Anyone no longer interacting loses their line.
    for (const [key, line] of this.lines) {
      if (activePairs.has(key)) continue;
      this.scene.remove(line);
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
      this.lines.delete(key);
    }
  }

  private _createLine(key: string): THREE.Line {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const material = new THREE.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geometry, material);
    this.scene.add(line);
    this.lines.set(key, line);
    return line;
  }
}
