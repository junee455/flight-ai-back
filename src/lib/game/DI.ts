import RAPIER from "@dimforge/rapier3d-compat";
import { Engine } from "./engine";

type DIState = {
  engine: Engine;
  world: RAPIER.World;
};

let diState: DIState;

export let DIReady = false;

export async function initDI() {
  await RAPIER.init();

  const gravity = { x: 0, y: -9.8, z: 0 };

  const world = new RAPIER.World(gravity);

  diState = {
    engine: new Engine(world),
    world,
  };

  DIReady = true;
}

export function DI(): DIState {
  if (!diState) {
    throw new Error("di not initiated");
  }

  return diState;
}
