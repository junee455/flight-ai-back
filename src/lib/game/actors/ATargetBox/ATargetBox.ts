import RAPIER, { World } from "@dimforge/rapier3d-compat";
import { DI, DIReady } from "../../DI";
import { AActor, RigidBodyReplicationDescriptor } from "../AActor";
import { ABullet } from "../Bullet/ABullet";

export class ATargetBox extends AActor<RigidBodyReplicationDescriptor> {
  override type = "ATargetBox";
  override replicated = true;

  rigidBody: RAPIER.RigidBody;

  constructor() {
    super();

    const { world } = DI();

    const rigidBodyDescription = RAPIER.RigidBodyDesc.dynamic();
    rigidBodyDescription.mass = 10;
    rigidBodyDescription.ccdEnabled = true;

    const colliderDescriptor = RAPIER.ColliderDesc.cuboid(4, 4, 4);
    colliderDescriptor.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

    this.rigidBody = world.createRigidBody(rigidBodyDescription);

    this.rigidBody.userData = this;

    world.createCollider(colliderDescriptor, this.rigidBody);
  }

  override destroy(): void {
    super.destroy();
    const { world } = DI();

    world.removeRigidBody(this.rigidBody);
  }
  override onCollide(other?: RAPIER.RigidBody): void {
    if (other?.userData instanceof ABullet) {
      this.destroy();
    }
  }

  getReplicationUserData() {
    return {
      rotation: this.rigidBody.rotation(),
      position: this.rigidBody.translation(),
      linearVelocity: this.rigidBody.linvel(),
      angularVelocity: this.rigidBody.angvel(),
    } as RigidBodyReplicationDescriptor;
  }
}
