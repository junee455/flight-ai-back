import * as THREE from "three";
import { Hono } from "hono";
import { upgradeWebSocket, websocket } from "@hono/bun";
import { DI, initDI } from "./lib/game/DI";
import { getCookie, setCookie } from "hono/cookie";
import { DB, User } from "./lib/db";
import { Game } from "./lib/simulation";
import { GameSession } from "./lib/game/session";
import { InputAircraftEvent } from "./lib/game/controller/AircraftController";
import { PlayerControllerProxy } from "./lib/game/controller/PlayerController";
import { ReplicationDescriptor } from "./lib/game/actors/AActor";

await initDI();

const app = new Hono();

const game = new Game();
const session = new GameSession(game);

const usersDB = new DB();

await usersDB.loadData();

const USER_DATA_COOKIE = "WT_UserData";

app.post("/register", async (c) => {
  const userCookie = getCookie(c, USER_DATA_COOKIE);

  if (userCookie) {
    setCookie(c, USER_DATA_COOKIE, userCookie);
    return c.json(JSON.parse(userCookie));
  }

  const newUser = await usersDB.newUser();

  setCookie(c, USER_DATA_COOKIE, JSON.stringify(newUser));
  return c.json(newUser);
});

app.get("/", async (c) => {
  return c.text("Hello Hono!");
});

app.post("/restartSimulation", async (c, next) => {
  // testCubeSimulation.restartSimulation();

  return c.body(null, 200);
});

app.post("/initSimulation", async (c, next) => {
  // if (!testCubeSimulation.simulationInitiated) {
  //   testCubeSimulation.initSimulation();
  // } else {
  //   testCubeSimulation.restartSimulation();
  // }

  return c.body(null, 200);
});

app.post("/respawn", async (c) => {
  const userData = JSON.parse(getCookie(c, USER_DATA_COOKIE) || "") as User;

  if (!userData) {
    throw new Error("User not found");
  }

  let userController = session.users.find((c) => c.user.id === userData.id);

  if (!userController) {
    userController = session.connectUser(userData);
    return c.body(null, 200);
  }

  session.respawnUser(userData);

  return c.body(null, 200);
});

app.post("/joinGame", async (c) => {
  type JoinGameResponse =
    | {
        success: true;
        playerController: PlayerControllerProxy;
      }
    | {
        success: false;
        error?: string;
      };

  try {
    const reqUserData = JSON.parse(
      getCookie(c, USER_DATA_COOKIE) || "",
    ) as User;

    if (!reqUserData) {
      throw new Error("User not found");
    }

    let userController = session.users.find(
      (c) => c.user.id === reqUserData.id,
    );

    if (!userController) {
      userController = session.connectUser(reqUserData);
    }

    if (!userController) {
      throw new Error("failed to create user controller");
    }

    const response: JoinGameResponse = {
      success: true,
      playerController: userController.getReplicationData(),
    };

    return c.json(response, 200);
  } catch (e) {
    const errorText = e instanceof Object ? JSON.stringify(e) : String(e);

    console.log("joinGame error: ", errorText);

    const response: JoinGameResponse = {
      success: false,
      error: errorText,
    };

    return c.json(response, 500);
  }
});

app.get(
  "/ws",
  upgradeWebSocket((c) => {
    let subscriber: () => void;

    const { engine } = DI();

    const userCookieStr = getCookie(c, USER_DATA_COOKIE);

    if(!userCookieStr) {
      return undefined;
    }

    const userCookie = JSON.parse(userCookieStr) as User;

    const userController = session.users.find(
      (u) => u.user.id === userCookie.id,
    );

    return {
      onOpen(_event, ws) {
        console.log("Client connected");
        ws.send("Welcome!");

        type ServerTick = {
          tick: number;
          serverEvents: unknown;
          actors: ReplicationDescriptor<unknown>[];
        };

        subscriber = () => {
          const replicationData: ServerTick = {
            tick: game.tick,
            serverEvents: engine.eventQueue,
            actors: engine.actors
              .filter((a) => a.replicated)
              .map((a) => a.getReplicationDescriptor()),
          };

          ws.send(JSON.stringify(replicationData));
        };

        game.engineUpdateSubscribers.push(subscriber);
      },

      onMessage(event, ws) {
        try {
          const inputEvent = JSON.parse(
            event.data as string,
          ) as InputAircraftEvent;

          userController?.consumeInputEvent(inputEvent);
        } catch {}
      },

      onClose() {
        game.engineUpdateSubscribers = game.engineUpdateSubscribers.filter(
          (s) => s !== subscriber,
        );
      },

      onError(event) {
        console.error("WebSocket error:", event);
      },
    };
  }),
);

export default {
  port: 1488,
  fetch: app.fetch,
  websocket,
};
