import type { BeliefId } from "../sim/beliefs.js";

// Shared belief identity colors — validated against the dark dashboard
// surface with the dataviz skill's palette checker (categorical, 2 slots,
// CVD/contrast/lightness all pass). Kept in one place since three render
// modules (belt, panel, history chart) all need the same two hexes.
export const BELIEF_COLOR: Record<BeliefId, string> = {
  a: "#5b6ee1",
  b: "#d9664f",
};
