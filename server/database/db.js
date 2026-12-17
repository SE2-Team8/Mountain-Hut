import sqlite3 from "sqlite3";
import "dotenv/config";

const db = new sqlite3.Database(process.env.DB_CONNECTION);

export const dbReady = new Promise((resolve, reject) => {
  db.on("open", () => {
    db.run("PRAGMA foreign_keys = ON", (err) => (err ? reject(err) : resolve()));
  });
  db.on("error", reject);
});

export default db;