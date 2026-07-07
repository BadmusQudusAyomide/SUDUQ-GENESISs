import * as THREE from "three";
import { Simulation } from "./sim/simulation.js";
import { createSceneRig } from "./render/scene.js";
import { AgentView } from "./render/agentView.js";
import { InteractionLines } from "./render/interactionLines.js";
import { RelationshipsPanel } from "./render/relationshipsPanel.js";
import { FoodSupplyMeter } from "./render/foodSupplyMeter.js";
import { BeliefPanel } from "./render/beliefPanel.js";
import { StatsPanel } from "./render/statsPanel.js";
import { NetworkPanel } from "./render/networkPanel.js";
import { BeliefHistoryChart } from "./render/beliefHistoryChart.js";
import { DebugOverlay } from "./render/debugOverlay.js";
import { SpeedControls } from "./render/speedControls.js";
import { PersistenceControls } from "./render/persistenceControls.js";
import { loadSnapshot, saveSnapshot } from "./render/persistence.js";

const container = document.getElementById("app");
if (!container) throw new Error("#app container not found");
const bottomToolbar = document.getElementById("bottom-toolbar");
if (!bottomToolbar) throw new Error("#bottom-toolbar container not found");
const dashboardPanels = document.getElementById("dashboard-panels");
if (!dashboardPanels) throw new Error("#dashboard-panels container not found");
const dashboardToggle = document.getElementById("dashboard-toggle");
if (!dashboardToggle) throw new Error("#dashboard-toggle button not found");

// On phone-sized screens the dashboard starts collapsed (out of the way of
// the 3D view) — the toggle button reveals it. On desktop it's always shown
// and the button stays hidden, so nothing changes for the existing dev setup.
if (window.matchMedia("(max-width: 768px)").matches) {
  dashboardPanels.classList.add("collapsed");
}
dashboardToggle.addEventListener("click", () => {
  dashboardPanels.classList.toggle("collapsed");
});

const simulation = new Simulation();
// Resume automatically where things left off — a page refresh (or Vite's
// dev-server reload) shouldn't reset a lifelong sim back to its starting state.
loadSnapshot(simulation);

const { scene, camera, renderer, labelRenderer, controls } = createSceneRig(
  container,
  simulation.world
);

const agentViews = simulation.agents.map((agent) => new AgentView(agent, scene));
const interactionLines = new InteractionLines(scene);
const relationshipsPanel = new RelationshipsPanel(dashboardPanels);
const foodSupplyMeter = new FoodSupplyMeter(dashboardPanels);
const beliefPanel = new BeliefPanel(dashboardPanels);
const statsPanel = new StatsPanel(dashboardPanels);
const networkPanel = new NetworkPanel(dashboardPanels);
const beliefHistoryChart = new BeliefHistoryChart(dashboardPanels);
const debugOverlay = new DebugOverlay(container);
const speedControls = new SpeedControls(bottomToolbar);
new PersistenceControls(bottomToolbar, simulation);

// Debug hover: raycast from the mouse into the scene each frame and find
// whichever agent body (if any) it's currently over.
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(-2, -2); // start off-screen so nothing's hovered before the first move
renderer.domElement.addEventListener("pointermove", (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
});
renderer.domElement.addEventListener("pointerleave", () => {
  pointer.set(-2, -2);
});

// Autosave: a periodic safety net plus a save the moment the tab is hidden
// or closed, so refreshing the page (or Vite hot-reloading) always has a
// near-current snapshot to resume from — no manual Save click required.
const AUTOSAVE_INTERVAL = 20;
let autosaveTimer = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveSnapshot(simulation);
});
window.addEventListener("beforeunload", () => saveSnapshot(simulation));

let lastTime = performance.now();
const MAX_DELTA = 0.1;

function frame(now: number): void {
  requestAnimationFrame(frame);

  const rawDelta = Math.min(MAX_DELTA, (now - lastTime) / 1000);
  lastTime = now;
  const delta = speedControls.paused ? 0 : rawDelta * speedControls.multiplier;

  simulation.tick(delta);
  for (const view of agentViews) view.sync();
  interactionLines.sync(simulation.agents);
  relationshipsPanel.sync(simulation.agents, simulation.relationships);
  foodSupplyMeter.sync(simulation.world);
  beliefPanel.sync(simulation.agents);
  statsPanel.sync(simulation.agents, simulation.world);
  networkPanel.sync(simulation.agents, simulation.relationships);
  beliefHistoryChart.sync(simulation.beliefHistory);

  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(agentViews.map((view) => view.mesh))[0];
  const hoveredId = hit ? (hit.object.userData["agentId"] as number) : null;
  const hoveredAgent = hoveredId != null ? simulation.agents.find((a) => a.id === hoveredId) ?? null : null;
  debugOverlay.sync(hoveredAgent, simulation.agents, simulation.relationships);

  autosaveTimer += delta;
  if (autosaveTimer >= AUTOSAVE_INTERVAL) {
    autosaveTimer = 0;
    saveSnapshot(simulation);
  }

  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

requestAnimationFrame(frame);
