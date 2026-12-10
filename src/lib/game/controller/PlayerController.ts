import { AAircraft } from "../actors/Aircraft/AAircraft";
import { User } from "../../db";
import { AircraftController, InputAircraftEvent } from "./AircraftController";
import { ActorID } from "../actors/AActor";

export type PlayerControllerProxy = {
  user: User;
  aircraftActorID: ActorID;
};

export class PlayerAircraftController extends AircraftController {
  constructor(public user: User) {
    super();
  }

  override possess(a: AAircraft) {
    super.possess(a);
    this.aircraft = a;
    a.userID = this.user.id;
  }

  override consumeInputEvent(e: InputAircraftEvent): void {
    super.consumeInputEvent(e);
  }

  override getReplicationData<PlayerControllerProxy>() {
    return {
      user: this.user,
      aircraftActorID: this.aircraft?.id || "",
    } as PlayerControllerProxy;
  }
}
