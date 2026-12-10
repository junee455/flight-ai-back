import RAPIER from "@dimforge/rapier3d-compat";
import { DI } from "../DI";

export type ActorType = string;
export type ActorID = string;

export type RigidBodyReplicationDescriptor = {
  position: RAPIER.Vector3;
  rotation: RAPIER.Rotation;
  linearVelocity: RAPIER.Vector3;
  angularVelocity: RAPIER.Vector3;
};

export type ReplicationDescriptor<UserData = never> = {
  type: ActorType;
  id: ActorID;
  userData?: UserData;
};

export abstract class AActor<T> {
  id: ActorID = "";
  type: ActorType = "AActor";
  replicated: boolean = false;
  authority: "SERVER" | "CLIENT" = "SERVER";

  constructor() {
    const { engine } = DI();

    engine.register(this);
  }

  step(dt: number) {}

  getReplicationUserData(): T {
    return null as T;
  }

  onCollide(other?: RAPIER.RigidBody) {}

  destroy() {
    const {engine} = DI();

    engine.destroyActor(this);
  }

  getReplicationDescriptor(): ReplicationDescriptor<T> {
    const userData: T = this.getReplicationUserData();

    return {
      id: this.id,
      type: this.type,
      userData,
    };
  }
}
