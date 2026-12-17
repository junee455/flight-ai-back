import * as THREE from "three";
import { AAircraft } from "../game/actors/Aircraft/AAircraft";
import { DI } from "../game/DI";
import RAPIER from "@dimforge/rapier3d-compat";
import { ATargetBox } from "../game/actors/ATargetBox/ATargetBox";

export class Game {
  engineUpdateSubscribers: (() => void)[] = [];

  tick: number = 0;

  constructor() {
    const globalDt = 1 / 60;

    const { engine, world } = DI();

    setInterval(() => {
      this.tick++;
      engine.tick = this.tick;
      engine.step(globalDt);
      this.engineUpdateSubscribers.forEach((s) => s());
    }, globalDt * 1000);

    const floor = RAPIER.ColliderDesc.cuboid(100, 1, 100);
    world.createCollider(floor);

    const targetBoxesNum = 0;

    for (let i = 0; i < targetBoxesNum; i++) {
      const randomPosition = [
        Math.random() * 40 - 20,
        10,
        Math.random() * 40 - 20,
      ];

      const box = new ATargetBox();
      box.rigidBody.setTranslation(new THREE.Vector3(...randomPosition), true);
      box.rigidBody.setRotation(
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(
            Math.random() - 0.5,
            Math.random() - 0.5,
            Math.random() - 0.5,
          ),
        ),
        true,
      );
    }
  }

  respawnAircraft() {
    
  }
  
  spawnAircraft() {
    const aircraft = new AAircraft();

    const initialHeight = 1;

    aircraft.rigidBody.setTranslation(
      new THREE.Vector3(
        Math.random() * 40 - 20,
        initialHeight,
        Math.random() * 40 - 20,
      ),
      true,
    );

    return aircraft;
  }
}
