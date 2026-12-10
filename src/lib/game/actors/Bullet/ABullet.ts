import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { DI } from "../../DI";
import {
  AActor,
  ActorID,
  ActorType,
  RigidBodyReplicationDescriptor,
} from "../AActor";
import { AAircraft } from "../Aircraft/AAircraft";

export class ABullet extends AActor<RigidBodyReplicationDescriptor> {
  type: ActorType = "ABullet";

  rigidBody: RAPIER.RigidBody;

  autoDestroyTimeout: ReturnType<typeof setTimeout>;

  constructor(
    public instigatorID: ActorID,
    position: THREE.Vector3Like,
    rotation: THREE.QuaternionLike,
    initialVelocity: THREE.Vector3Like,
  ) {
    super();

    const { world } = DI();

    const bodyDescription = RAPIER.RigidBodyDesc.dynamic();

    bodyDescription.setGravityScale(1 / 3);
    bodyDescription.setRotation(rotation);
    bodyDescription.setTranslation(position.x, position.y, position.z);

    bodyDescription.mass = 0.01;

    bodyDescription.ccdEnabled = true;

    bodyDescription.setLinvel(
      ...new THREE.Vector3(0, 0, -100)
        .applyQuaternion(rotation)
        .add(initialVelocity)
        .toArray(),
    );

    bodyDescription.setLinearDamping(0);

    this.rigidBody = world.createRigidBody(bodyDescription);

    const bulletColliderDesc = RAPIER.ColliderDesc.ball(0.1);
    bulletColliderDesc.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

    world.createCollider(bulletColliderDesc, this.rigidBody);

    this.rigidBody.userData = this;

    this.autoDestroyTimeout = setTimeout(() => {
      this.destroy();
    }, 2000);
  }

  override getReplicationUserData(): RigidBodyReplicationDescriptor {
    return {
      rotation: this.rigidBody.rotation(),
      position: this.rigidBody.translation(),
      linearVelocity: this.rigidBody.linvel(),
      angularVelocity: this.rigidBody.angvel(),
    };
  }

  override onCollide(other: RAPIER.RigidBody) {
    const { engine } = DI();

    if (other.userData instanceof AAircraft) {
      other.userData.onHit();

      engine.pushEvent({
        type: "hit",
        instigatorID: this.instigatorID,
        targetID: other.userData.id,
      });
    }

    clearTimeout(this.autoDestroyTimeout);
    this.destroy();
  }

  override destroy() {
    super.destroy();
    const { world, engine } = DI();
    world.removeRigidBody(this.rigidBody);

    engine.actors = engine.actors.filter((a) => a.id !== this.id);

    console.log("destroy");
  }
}
