import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import {
  AActor,
  RigidBodyReplicationDescriptor,
  type ReplicationDescriptor,
} from "../AActor";
import { DI } from "../../DI";
import { LiftSurface, LiftSurfaceSimulator } from "./liftSurface";
import { ABullet } from "../Bullet/ABullet";

export type AAircraftReplicateData = {
  shotsPerSecond: number;
  maxThrust: number;
  thrust: number;
  shooting: boolean;
  hp: number;
  userID: string;
} & RigidBodyReplicationDescriptor;

export class AAircraft extends AActor<AAircraftReplicateData> {
  readonly shotsPerSecond = 10;

  shotTimer = 0;

  hp: number = 10;

  userID: string = "";

  maxThrust = 40;
  thrust: number = 0;

  override type = "AAircraft";
  override replicated = true;

  rigidBody: RAPIER.RigidBody;

  liftSurfaceSimulator = new LiftSurfaceSimulator();

  shooting: boolean = false;

  liftSurfaces: LiftSurface[] = [
    // wings
    {
      position: new THREE.Vector3(-2.5, -0.3, 0),
      normal: new THREE.Vector3(0.1, 1, 0).normalize(),
      area: 1.5,
    },
    {
      position: new THREE.Vector3(2.5, -0.3, 0),
      normal: new THREE.Vector3(-0.1, 1, 0).normalize(),
      area: 1.5,
    },
    // stabs
    {
      position: new THREE.Vector3(0, 0, 4),
      normal: new THREE.Vector3(0, 1, 0),
      area: 1,
    },
    // face
    {
      position: new THREE.Vector3(0, 0, 0),
      normal: new THREE.Vector3(0, 0, 1),
      area: 0.1,
    },
    // vertical body
    {
      position: new THREE.Vector3(0, 0, 0),
      normal: new THREE.Vector3(1, 0, 0),
      area: 0.5,
    },
    // rudder
    {
      position: new THREE.Vector3(0, 1, 3.5),
      normal: new THREE.Vector3(1, 0, 0),
      area: 0.5,
    },
  ].map((s) => ({
    ...s,
    area: s.area * 1,
  }));

  constructor(initialPosition?: THREE.Vector3) {
    super();
    const { world } = DI();

    const rigidBodyDescription = RAPIER.RigidBodyDesc.dynamic();

    const mass = 4;

    const angularInertia = mass * 1.2;

    rigidBodyDescription.mass = mass;
    rigidBodyDescription.linearDamping = 0;
    rigidBodyDescription.principalAngularInertia = {
      x: angularInertia,
      y: angularInertia,
      z: angularInertia,
    };
    rigidBodyDescription.setCcdEnabled(true);

    rigidBodyDescription.angularDamping = 0;

    const q4 = (x = 0, y = 0, z = 0, w = 1) => new THREE.Quaternion(x, y, z, w);

    const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

    this.rigidBody = world.createRigidBody(rigidBodyDescription);

    this.thrust = 0;

    // this.rigidBody.setLinvel(v3(0, 0, -40), true);

    this.rigidBody.setTranslation(
      new THREE.Vector3(0, 0, 0).add(
        initialPosition || new THREE.Vector3(0, 0, 0),
      ),
      true,
    );

    type ColliderBox = {
      position: THREE.Vector3;
      rotation: THREE.Quaternion;
      scale: THREE.Vector3;
    };

    const collidersScale = 0.1;

    const colliders: ColliderBox[] = [
      {
        rotation: q4(),
        position: v3(0, 0, 0),
        scale: v3(1, 1, 4).multiply(v3(0.8, 1.2, 2)),
      },
      // wings
      {
        rotation: q4().setFromEuler(new THREE.Euler(0, 0, Math.asin(-0.1))),
        position: v3(-2.5, -0.5, -0.65),
        scale: v3(5, 0.2, 1.5),
      },
      {
        rotation: q4().setFromEuler(new THREE.Euler(0, 0, Math.asin(0.1))),
        position: v3(2.5, -0.5, -0.65),
        scale: v3(5, 0.2, 1.5),
      },
      // stabs
      {
        rotation: q4(),
        position: v3(0, 0, 4),
        scale: v3(4, 0.15, 1),
      },
      // rudder
      {
        rotation: q4(),
        position: v3(0, 1, 3.5),
        scale: v3(0.15, 2, 1),
      },
    ];

    colliders.forEach((c) => {
      const colliderDescription = RAPIER.ColliderDesc.cuboid(
        ...c.scale.multiplyScalar(collidersScale).toArray(),
      )
        .setTranslation(
          ...c.position.multiplyScalar(collidersScale * 2).toArray(),
        )
        .setRotation(c.rotation)
        .setMass(0);

      world.createCollider(colliderDescription, this.rigidBody);
    });

    this.applyLiftSurfacesRotation();

    this.liftSurfaceSimulator.rigidBody = this.rigidBody;

    this.rigidBody.userData = this;
  }

  applyLiftSurfacesRotation() {
    this.liftSurfaceSimulator.surfaces = this.liftSurfaces.map((s) => {
      const rigidBodyQuat = new THREE.Quaternion().copy(
        this.rigidBody.rotation(),
      );

      const newNormal = s.normal.clone().applyQuaternion(rigidBodyQuat);

      const newPosition = s.position.clone().applyQuaternion(rigidBodyQuat);

      return {
        ...s,
        position: newPosition,
        normal: newNormal,
      };
    });
  }

  override getReplicationUserData() {
    return {
      rotation: this.rigidBody.rotation(),
      position: this.rigidBody.translation(),
      linearVelocity: this.rigidBody.linvel(),
      angularVelocity: this.rigidBody.angvel(),
      maxThrust: this.maxThrust,
      thrust: this.thrust,
      shotsPerSecond: this.shotsPerSecond,
      shooting: this.shooting,
      hp: this.hp,
      userID: this.userID,
    } as AAircraftReplicateData;
  }

  override step(dt: number): void {
    this.rigidBody.resetForces(true);
    this.rigidBody.resetTorques(true);

    this.shotTimer = Math.max(0, this.shotTimer - dt);

    this.applyLiftSurfacesRotation();

    const rigidBodyQuat = new THREE.Quaternion().copy(
      this.rigidBody!.rotation(),
    );

    let forceVector = new THREE.Vector3(
      0,
      0,
      -this.thrust * this.maxThrust,
    ).applyQuaternion(rigidBodyQuat);

    this.rigidBody!.addForce(forceVector, true);

    this.liftSurfaceSimulator.applyForces();

    if (this.shooting) {
      this.shoot();
    }

    super.step(dt);
  }

  lastRotationInput: THREE.Euler = new THREE.Euler(0, 0, 0);

  applyRotationInput(input: THREE.Euler) {
    if (this.hp <= 0) {
      return;
    }

    this.lastRotationInput = input;

    let { x, y, z } = input;

    const RAD = 1 / (180 / Math.PI);

    // stabilizers
    const stabMaxAngle = 30;

    this.liftSurfaces[2].normal = new THREE.Vector3(0, 1, 0).applyEuler(
      new THREE.Euler(-x * stabMaxAngle * RAD, 0, 0),
    );

    const aeleronsTrim = 0;

    const aeleronsMaxAngle = 10;

    // aelerons
    this.liftSurfaces[0].normal = new THREE.Vector3(0.1, 1, 0)
      .normalize()
      .applyEuler(
        new THREE.Euler(-(z - aeleronsTrim) * aeleronsMaxAngle * RAD, 0, 0),
      );
    this.liftSurfaces[1].normal = new THREE.Vector3(-0.1, 1, 0)
      .normalize()
      .applyEuler(
        new THREE.Euler((z + aeleronsTrim) * aeleronsMaxAngle * RAD, 0, 0),
      );

    // rudder
    this.liftSurfaces[5].normal = new THREE.Vector3(1, 0, 0).applyEuler(
      new THREE.Euler(0, -y * 10 * RAD, 0),
    );
  }

  destroy(): void {
    const { world } = DI();

    world.removeRigidBody(this.rigidBody);

    super.destroy();
  }

  setThrust(newThrust: number) {
    this.thrust = Math.max(0, Math.min(newThrust, 1));
  }

  onHit() {
    this.hp--;
    if (this.hp <= 0) {
      this.hp = 0;
    }
  }

  shoot() {
    if (this.shotTimer > Number.EPSILON) {
      return;
    }

    const rotation = new THREE.Quaternion().copy(this.rigidBody.rotation());

    new ABullet(
      this.id,
      new THREE.Vector3()
        .copy(this.rigidBody.translation())
        .add(new THREE.Vector3(0, 0, -2).applyQuaternion(rotation)),
      rotation,
      this.rigidBody.linvel(),
    );

    this.shotTimer = 1 / this.shotsPerSecond;
  }
}
