import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import { assertDatabaseUrl } from "./database-url";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (url) assertDatabaseUrl(url);

const pool = url
  ? createPool({ uri: url, timezone: "Z", waitForConnections: true, connectionLimit: 10, flags: ["FOUND_ROWS"] })
  : null;

export const getDb = () => {
  if (!pool) throw new Error("DATABASE_URL is not set");
  return drizzle(pool, { schema, mode: "default" });
};
