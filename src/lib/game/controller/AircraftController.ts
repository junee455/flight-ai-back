import * as THREE from "three";
import { AAircraft } from "../actors/Aircraft/AAircraft";

export type InputAircraftEvent =
  | {
      type: "shoot";
      shooting: boolean;
    }
  | {
      type: "rotation";
      angles: [number, number, number];
    }
  | {
      type: "thrust";
      thrust: number;
    };

export abstract class AircraftController {
  aircraft?: AAircraft;

  possess(a: AAircraft) {
    this.aircraft = a;
  }

  consumeInputEvent(e: InputAircraftEvent) {
    if (!this.aircraft) {
      return;
    }

    if (this.aircraft.hp <= 0) {
      return;
    }

    if (e.type === "thrust") {
      this.aircraft.setThrust(e.thrust);
    }

    if (e.type === "rotation") {
      this.aircraft.applyRotationInput(new THREE.Euler(...e.angles));
    }

    if (e.type === "shoot") {
      this.aircraft.shooting = e.shooting;
    }
  }

  abstract getReplicationData<T>(): T;
}
