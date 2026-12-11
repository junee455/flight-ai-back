import * as THREE from "three";
import { User } from "../../db";
import { Game } from "../../simulation";
import { PlayerAircraftController } from "../controller/PlayerController";
import { DI } from "../DI";

export class GameSession {
  users: PlayerAircraftController[] = [];

  constructor(public game: Game) {}

  respawnUser(user: User) {
    const existingUser = this.users.find((u) => u.user.id === user.id);

    const { engine } = DI();

    if (!existingUser?.aircraft) {
      return;
    }

    const { aircraft } = existingUser;

    const initialHeight = 1;

    aircraft.hp = 10;

    aircraft.thrust = 0;
    aircraft.rigidBody.setTranslation(
      new THREE.Vector3(
        Math.random() * 40 - 20,
        initialHeight,
        Math.random() * 40 - 20,
      ),
      true,
    );

    aircraft.rigidBody.setRotation(new THREE.Quaternion(), true);
    aircraft.rigidBody.setLinvel(new THREE.Vector3(), true);
    aircraft.rigidBody.setAngvel(new THREE.Vector3(), true);
  }

  connectUser(user: User) {
    const existingUser = this.users.find((u) => u.user.id === user.id);

    if (existingUser) {
      return existingUser;
    }

    const aircraft = this.game.spawnAircraft();
    const controller = new PlayerAircraftController(user);
    this.users.push(controller);
    controller.possess(aircraft);

    return controller;
  }
}
