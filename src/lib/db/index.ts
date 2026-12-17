import { generateRandomName } from "../utils";

export type UserID = string;

const DATA_FILE_NAME = "users.txt";

export type User = {
  id: UserID;
  name: string;
  pwd: string;
};

export class DB {
  lastUserID = 0;

  users: User[] = [];

  constructor() {}

  async newUser() {
    this.lastUserID++;
    const newUser: User = {
      id: `${this.lastUserID}`,
      name: generateRandomName(),
      pwd: crypto.randomUUID(),
    };

    this.users.push(newUser);

    await this.saveData();

    return newUser;
  }

  getUser(id: string) {
    return this.users.find((u) => u.id === id);
  }

  async saveData() {
    const dataStr = JSON.stringify(this.users);

    await Bun.write(DATA_FILE_NAME, dataStr);
  }

  async loadData(): Promise<unknown | undefined> {
    try {
      let file = Bun.file(DATA_FILE_NAME);

      if (!(await file.exists())) {
        await Bun.write(DATA_FILE_NAME, JSON.stringify([]));
        file = Bun.file(DATA_FILE_NAME);
      }

      const dataStr = await file.text();

      this.users = JSON.parse(dataStr);

      this.lastUserID = Math.max(...this.users.map((u) => Number(u.id)), 0);

      return undefined;
    } catch (error) {
      return error;
    }
  }
}
