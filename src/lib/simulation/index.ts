import RAPIER from "@dimforge/rapier3d-compat";

export async function initSimulation() {
  await RAPIER.init();

  const gravity = { x: 0, y: -9.8, z: 0 };

  const world = new RAPIER.World(gravity);

  return world;
}

export * from "./Game";
