import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { AAircraft } from "../game/actors/Aircraft/AAircraft";
import { ATestCube } from "../game/actors/ATestCube";
import { DI } from "../game/DI";

export class TestCubeSimulation {
  testAircraft?: AAircraft;
  testCube?: ATestCube;
  simulationInitiated = false;

  engineUpdateSubscribers: (() => void)[] = [];

  initSimulation() {
    const globalDt = 1 / 60;

    const { engine, world } = DI();

    setInterval(() => {
      engine.step(globalDt);
      this.engineUpdateSubscribers.forEach((s) => s());
    }, globalDt * 1000);

    const floor = RAPIER.ColliderDesc.cuboid(20, 1, 20);
    world.createCollider(floor);

    this.testCube = new ATestCube();
    this.testCube.rigidBody.setTranslation(new THREE.Vector3(0, 10, 0), true);
    this.testCube.rigidBody.setRotation(
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.2, 0.3)),
      true,
    );

    this.testAircraft = new AAircraft(new THREE.Vector3(2, 2, 2));

    this.simulationInitiated = true;
  }

  restartSimulation() {
    if (!this.simulationInitiated) {
      this.initSimulation();
    }

    const { testAircraft, testCube } = this;

    if (!testAircraft || !testCube) {
      return;
    }

    testCube.rigidBody.resetForces(true);
    testCube.rigidBody.resetTorques(true);
    testCube.rigidBody.setLinvel(new THREE.Vector3(), true);
    testCube.rigidBody.setTranslation(new THREE.Vector3(0, 10, 0), true);
    testCube.rigidBody.setRotation(
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.2, 0.3)),
      true,
    );

    testAircraft.rigidBody.resetForces(true);
    testAircraft.rigidBody.resetTorques(true);
    testAircraft.rigidBody.setLinvel(new THREE.Vector3(), true);
    testAircraft.rigidBody.setTranslation(new THREE.Vector3(2, 2, 2), true);
    testAircraft.rigidBody.setRotation(
      new THREE.Quaternion().setFromEuler(new THREE.Euler()),
      true,
    );
  }
}
