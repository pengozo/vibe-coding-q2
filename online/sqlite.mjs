// Dieselben SQL-Abfragen wie auf dem Worker, mit der eingebauten SQLite-Datenbank von Node.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
export function createDB() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  return {
    prepare(sql) {
      const statement = db.prepare(sql);
      return {
        bind(...args) {
          return { first: () => statement.get(...args), run: () => statement.run(...args), all: () => ({ results: statement.all(...args) }) };
        },
      };
    },
    close() {
      db.close();
    },
  };
}
