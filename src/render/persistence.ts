import type { Simulation, SimulationSnapshot } from "../sim/simulation.js";

const STORAGE_KEY = "suduq-genesis-save";

export function hasSavedSnapshot(): boolean {
  return localStorage.getItem(STORAGE_KEY) !== null;
}

export function saveSnapshot(simulation: Simulation): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(simulation.toJSON()));
}

// Returns true if a save existed and was applied.
export function loadSnapshot(simulation: Simulation): boolean {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return false;
  simulation.loadSnapshot(JSON.parse(raw) as SimulationSnapshot);
  return true;
}
