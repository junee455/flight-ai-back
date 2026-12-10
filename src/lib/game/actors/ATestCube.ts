import * as THREE from "three";
import { AActor, ReplicationDescriptor } from "./AActor";
import RAPIER from "@dimforge/rapier3d-compat";
import { DI } from "../DI";

export type ATestCubeReplicateData = {
  position: RAPIER.Vector3;
  rotation: RAPIER.Rotation;
};

export class ATestCube extends AActor<ATestCubeReplicateData> {
  rigidBody: RAPIER.RigidBody;
  override type = "ATestCube";

  constructor() {
    super();

    const { world } = DI();

    const cubeRBDesc = RAPIER.RigidBodyDesc.dynamic();
    const cubeColliderDesc = RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5);

    cubeRBDesc.translation = {
      x: 0,
      y: 20,
      z: 0,
    };

    cubeRBDesc.rotation = new THREE.Quaternion()
      .setFromEuler(new THREE.Euler(0.1, 0.2, 0.3))
      .clone();

    this.rigidBody = world.createRigidBody(cubeRBDesc);

    world.createCollider(cubeColliderDesc, this.rigidBody);
  }

  override getReplicationUserData() {
    return {
      rotation: this.rigidBody.rotation(),
      position: this.rigidBody.translation(),
    };
  }
}
