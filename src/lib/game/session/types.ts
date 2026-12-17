import { UserID } from "../../db";

export type Message = {
  userId: UserID;
  message: string;
  id: string;
};

export type MessageDisplay = {
  id: string;
  userName: string;
  message: string;
};
