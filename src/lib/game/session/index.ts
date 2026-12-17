import * as THREE from "three";
import { User, UserID } from "../../db";
import { Game } from "../../simulation";
import { PlayerAircraftController } from "../controller/PlayerController";
import { DI } from "../DI";
import { Message, MessageDisplay } from "./types";

export class GameSession {
  users: PlayerAircraftController[] = [];

  msgLastId = 0;

  private messages: Message[] = [];

  messagesSubscribers: ((msg: MessageDisplay[]) => void)[] = [];

  userMap: Map<UserID, User> = new Map();

  constructor(public game: Game) {}

  notifySubscribers(msgDisplay: MessageDisplay) {
    this.messagesSubscribers.forEach((s) => s([msgDisplay]));
  }

  messagesSubscribe(subscriber: (msg: MessageDisplay[]) => void) {
    this.messagesSubscribers.push(subscriber);
    const messages = this.getMessages();
    subscriber(messages);
  }

  pushMessage(message: string, userId: UserID) {
    this.msgLastId++;

    const nextMessage = {
      id: `${this.msgLastId}`,
      userId,
      message,
    } as Message;

    this.messages.push(nextMessage);

    this.notifySubscribers({
      userName: this.userMap.get(nextMessage.userId)?.name || "",
      id: nextMessage.id,
      message: nextMessage.message,
    });
  }

  getMessages(): MessageDisplay[] {
    return this.messages.map(
      (m) =>
        ({
          userName: this.userMap.get(m.userId)?.name || "",
          id: m.id,
          message: m.message,
        }) as MessageDisplay,
    );
  }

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
    this.userMap.set(user.id, user);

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
