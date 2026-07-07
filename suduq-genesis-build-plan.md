# Suduq Genesis — Build Plan

## Vision

A small artificial-life / society simulation. It starts as a single house with a
handful of people, each with their own needs, routines, and personality. Over
time, more systems get layered in — relationships, work, beliefs, multiple
houses, a whole street, a whole town — so behavior keeps emerging that wasn't
explicitly scripted.

The point of the project is to **watch it come alive**: simple rules per
person, complex and sometimes surprising results once many people interact.
This is not meant to be a finished "product" — it's an ongoing sandbox that
should stay fun and visibly alive at every stage, not a slow build toward a
distant payoff.

## Why this shape, not Godot

This project deliberately runs as **pure code** (JS/Canvas, optionally
Three.js later for visual flair), not a game engine with a visual scene
editor. The owner wants to move fast, experiment constantly, and have Claude
Code directly read/write the logic — not hand-place nodes in a separate
editor. Every feature below should be buildable by describing it and having
Claude Code implement it directly in the codebase.

## Tech Stack

- **Language:** TypeScript throughout — owner's standing preference, applied
  from the start rather than deferred.
- **Rendering:** Three.js from the start — a stylized 3D "dollhouse" view
  (cutaway house, soft lighting, orbit/zoom camera) rather than flat 2D.
- **Tooling:** Vite as the dev server/bundler. Minimal config, native TS
  support, instant hot-reload on save — chosen specifically to keep
  iteration fast even with a build step in the loop. `npm run dev` to start.
- **No external simulation/physics libraries** for the core agent logic — the
  needs/decision system should stay simple, hand-rolled, and easy to read and
  extend quickly. No UI framework (React/etc.) either — vanilla Three.js
  keeps the render layer as simple and directly editable as the sim layer.

## Core Building Blocks

### Agent (Person)
Each person is a simple object/class with:
- Position (x, y)
- Needs: hunger, energy, at minimum — expandable later (hygiene, social, fun)
- A personality profile: a few numeric traits (e.g. laziness, sociability,
  messiness) that bias decisions
- A current state (idle, seeking_food, eating, seeking_bed, sleeping, wandering,
  socializing, working, etc. — expandable)
- A name

### World / Environment
- A house (or later, houses) with defined zones: kitchen/food spot, bed spot,
  eventually more (bathroom, living room, workspace)
- A simple day/night or tick-based time system driving need decay/growth
- Later: multiple houses, shared public spaces, a simple map

### Simulation Loop
- A single `update(delta)` function driving all agents each frame
- Each agent independently evaluates its needs and decides its next action
- Rendering is a separate concern from simulation logic — draw the current
  state, don't compute behavior in the render step

## Phased Roadmap

### Phase 1 — Single Person, Core Needs Loop (rebuild what Godot version proved)
- One person, hunger + energy needs, ticking up over time
- Fixed food/bed spots
- State machine: idle → seeking_food/seeking_bed → eating/sleeping → idle
- Wandering when no need is urgent
- Rendered as a simple shape (circle/square) with a visible label or bar
  showing current need levels and state
- **Milestone:** one person visibly living an autonomous loop, readable on
  screen without needing to check a console.

### Phase 2 — Multiple People, Same Space
- Spawn several people (3-5) into the same house, each running independently
- Each with a random/unique personality profile affecting need decay rates or
  wander behavior (e.g. lazier people get tired faster, sociable people wander
  more)
- Visual distinction per person (color, name label)
- **Milestone:** several independent people visibly coexisting, each making
  their own decisions, occasionally crossing paths.

### Phase 3 — Relationships
- A simple relationship value between each pair of people (e.g. -100 to 100)
- Proximity-based interaction: when two people are near each other and idle,
  a small interaction occurs that nudges their relationship value
  (compatibility based on personality traits makes this rise or fall)
- Visual feedback for interactions (a brief icon, line, or color flash)
- **Milestone:** watchable friendships/rivalries forming between specific
  named people over time, not just abstract stats.

### Phase 4 — Work & Economy (lightweight) ✅
- Each person can have a simple job/role and an energy-for-money tradeoff
- Basic resource: money or "food supply" that must be replenished by someone
  working, rather than food being infinite
- **Implementation choice:** went with a single shared `foodSupply` resource
  rather than adding a separate money currency — eating draws it down,
  working (anyone can, no fixed job assignment) replenishes it, scaled down
  by laziness. One resource was enough to create real pressure without an
  extra conversion layer to reason about.
- **Milestone:** the house's survival depends on someone actually working —
  the beginning of real economic pressure.

### Phase 5 — Belief / Idea Spread (the distinctive angle) ✅
- Each person can hold a simple belief value or category
- Beliefs can spread through proximity/interaction, with some resistance
  based on personality (skepticism trait, sociability, etc.)
- Track and visualize how beliefs shift across the population over time
  (e.g. a simple chart or color-coding of agents by current belief)
- **Implementation choice:** two competing abstract beliefs ("Belief A" /
  "Belief B"), each agent holding a category + strength (0-1). Spread piggybacks
  on the existing Phase 3 interaction system rather than a separate proximity
  check — same-belief pairs reinforce each other, differing pairs each push
  against the other's conviction, scaled by a new `skepticism` trait and by
  the *existing relationship value* (trusted friends are more persuasive than
  strangers). A belief flips once strength bottoms out. Visualized as a
  waist-height color belt per person (opacity = conviction) plus a live
  population-wide proportion bar/counts panel.
- **Milestone:** observable, emergent spread (or resistance) of an idea
  through the population — not scripted, a result of the interaction rules.

### Phase 6 — Scale Out
- Multiple houses / a small neighborhood
- People can move between houses, form new households
- Simple family units (partners, children) as an optional extension
- **Milestone:** a small "village" of interacting households, not just one
  house.

### Phase 7 — Polish & Tools (ongoing, not a hard endpoint)
- A stats dashboard: population count, average need levels, relationship
  network view, belief distribution over time ✅
- Speed controls (pause, fast-forward) ✅
- Save/load simulation state as JSON ✅ (manual save/load buttons, localStorage)
- Debug overlays: show each agent's current state/need values on hover ✅
  (full precision: exact needs, every personality trait, every relationship,
  via raycasting onto each agent's 3D body)
- First pass done. Still open for later: JSON file export/import (not just
  localStorage), auto-save, more debug overlays as new systems get added.

## Working Principles for Claude Code

- Keep the simulation logic and rendering logic in separate files/functions —
  never compute behavior inside a draw call.
- Every new feature should have a visible, observable effect within the same
  session it's added — this project is meant to stay fun to watch, not
  accumulate invisible plumbing.
- Prefer small, working increments over large speculative systems. Each phase
  above should be shippable and watchable on its own before moving to the next.
- No feature is "final" — this is an evolving sandbox. It's fine to revisit
  and rework earlier systems (e.g. the state machine) as new features demand
  more nuance.
