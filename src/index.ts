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
import { MessageDisplay } from "./lib/game/session/types";

await initDI();

const app = new Hono();

const game = new Game();
const session = new GameSession(game);

const usersDB = new DB();

await usersDB.loadData();

const USER_DATA_COOKIE = "WT_UserData";

function verifyUserCookie(cookie: string): User | undefined {
  try {
    const userData = JSON.parse(cookie) as User;
    const dbUser = usersDB.getUser(userData.id);

    if (dbUser?.pwd !== userData.pwd) {
      return undefined;
    }

    return dbUser;
  } catch {
    return undefined;
  }
}

app.post("/register", async (c) => {
  const userCookie = getCookie(c, USER_DATA_COOKIE);

  if (userCookie) {
    const dbUser = verifyUserCookie(userCookie);

    if (!dbUser) {
      setCookie(c, USER_DATA_COOKIE, "");
      return c.body(null, 403);
    }

    setCookie(c, USER_DATA_COOKIE, userCookie);
    return c.json(dbUser);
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
  const userCookie = getCookie(c, USER_DATA_COOKIE);

  if (!userCookie) {
    throw new Error("User not found");
  }

  const userData = verifyUserCookie(userCookie);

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

app.get("/messages", async (c) => {
  const userCookieStr = getCookie(c, USER_DATA_COOKIE);

  if (!userCookieStr) {
    c.body(null, 403);
    return;
  }

  const userData = verifyUserCookie(userCookieStr);

  if (!userData) {
    c.body(null, 403);
    return;
  }

  const messages = session.getMessages();

  return c.json({
    messages,
  });
});

app.post("/messages/send", async (c) => {
  const userCookieStr = getCookie(c, USER_DATA_COOKIE);

  if (!userCookieStr) {
    return c.body(null, 403);
  }

  const userData = verifyUserCookie(userCookieStr);

  if (!userData) {
    return c.body(null, 403);
  }

  type SendMessageReq = {
    message: string;
  };

  const data = (await c.req.json()) as SendMessageReq;

  if (!data.message.trim()) {
    return c.json(
      {
        error: "Message can not be empty",
      },
      500,
    );
  }

  session.pushMessage(data.message, userData.id);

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
    const reqUserData = verifyUserCookie(getCookie(c, USER_DATA_COOKIE) || "");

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
    let gameEventsSubscriber: () => void;

    const { engine } = DI();

    const userCookieStr = getCookie(c, USER_DATA_COOKIE);

    if (!userCookieStr) {
      c.body(null, 403);
      return;
    }

    const userData = verifyUserCookie(userCookieStr);

    if (!userData) {
      c.body(null, 403);
      return;
    }

    const userController = session.users.find((u) => u.user.id === userData.id);

    return {
      onOpen(_event, ws) {
        console.log("Client connected");
        ws.send("Welcome!");

        type ServerTick = {
          tick: number;
          serverEvents: unknown;
          actors: ReplicationDescriptor<unknown>[];
        };

        type ChatMessage = {
          channel: "Chat";
          messages: MessageDisplay[];
        };

        gameEventsSubscriber = () => {
          const replicationData: ServerTick = {
            tick: game.tick,
            serverEvents: engine.eventQueue,
            actors: engine.actors
              .filter((a) => a.replicated)
              .map((a) => a.getReplicationDescriptor()),
          };

          ws.send(JSON.stringify(replicationData));
        };

        const chatSubscriber = (msg: MessageDisplay[]) => {
          const messages: ChatMessage = {
            channel: "Chat",
            messages: msg,
          };

          ws.send(JSON.stringify(messages));
        };

        session.messagesSubscribe(chatSubscriber);

        game.engineUpdateSubscribers.push(gameEventsSubscriber);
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
          (s) => s !== gameEventsSubscriber,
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
