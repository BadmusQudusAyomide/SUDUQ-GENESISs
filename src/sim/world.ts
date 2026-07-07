export interface Point {
  x: number;
  z: number;
}

const MAX_FOOD_SUPPLY = 100;
const STARTING_FOOD_SUPPLY = 60;

export class World {
  readonly floor = { width: 8, depth: 8 };
  readonly foodSpot: Point = { x: -2.8, z: -2.8 };
  readonly bedSpot: Point = { x: 2.8, z: -2.8 };
  readonly workSpot: Point = { x: 0, z: -2.8 };

  // Shared household resource (Phase 4). Eating draws it down; working
  // replenishes it. If it runs out, eating stops helping until someone
  // goes and earns more — that's the economic pressure.
  foodSupply = STARTING_FOOD_SUPPLY;

  randomFloorPoint(): Point {
    const margin = 0.8;
    const hw = this.floor.width / 2 - margin;
    const hd = this.floor.depth / 2 - margin;
    return {
      x: (Math.random() * 2 - 1) * hw,
      z: (Math.random() * 2 - 1) * hd,
    };
  }

  // Returns true and deducts if there was enough supply to eat from.
  consumeFood(amount: number): boolean {
    if (this.foodSupply < amount) return false;
    this.foodSupply -= amount;
    return true;
  }

  produceFood(amount: number): void {
    this.foodSupply = Math.min(MAX_FOOD_SUPPLY, this.foodSupply + amount);
  }
}
