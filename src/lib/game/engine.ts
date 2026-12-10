import RAPIER from "@dimforge/rapier3d-compat";
import { AActor, ActorID } from "./actors/AActor";

type EventSharedData = {
  tick: number;
};

type ActorDestroy = {
  type: "destroy";
  id: ActorID;
};

type ActorHit = {
  type: "hit";
  instigatorID: ActorID;
  targetID: ActorID;
};

type EngineEvent = ActorDestroy | ActorHit;

export class Engine {
  actors: AActor<unknown>[] = [];

  lastID = 0;

  globalEventQueue: RAPIER.EventQueue;

  eventQueue: (EngineEvent & EventSharedData)[] = [];

  tick: number = 0;

  constructor(public world: RAPIER.World) {
    world.timestep = 1 / 60;

    this.globalEventQueue = new RAPIER.EventQueue(true);
  }

  pushEvent(event: EngineEvent) {
    this.eventQueue.push({
      ...event,
      tick: this.tick,
    });
  }

  destroyActor(actor: AActor<unknown>) {
    this.actors = this.actors.filter((a) => a.id !== actor.id);

    if (actor.replicated) {
      this.pushEvent({
        type: "destroy",
        id: actor.id,
      });
    }
  }

  register<T>(actor: AActor<T>) {
    this.lastID++;
    actor.id = `${this.lastID}`;
    this.actors.push(actor);
  }

  step(dt: number) {
    this.world.step(this.globalEventQueue);
    this.actors.forEach((a) => a.step(dt));

    this.globalEventQueue.drainCollisionEvents((id1, id2, started) => {
      const body1 = this.world.getCollider(id1).parent();
      const body2 = this.world.getCollider(id2).parent();

      if (body1?.userData instanceof AActor) {
        body1.userData.onCollide(body2 || undefined);
      }

      if (body2?.userData instanceof AActor) {
        body2.userData.onCollide(body1 || undefined);
      }
    });
  }
}
