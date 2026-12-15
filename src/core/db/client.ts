import { drizzle } from "drizzle-orm/mysql2";
import { createPool, type Pool } from "mysql2/promise";
import { assertDatabaseUrl } from "./database-url";
import { describeDbError } from "./describe-db-error";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (url) assertDatabaseUrl(url);

// Drizzle reports every failure as "Failed query" and hides the cause. Log the cause (no SQL, no values).
const LOGGED_METHODS = new Set<string | symbol>(["query", "execute", "getConnection"]);
const withErrorLogging = (target: Pool): Pool =>
  new Proxy(target, {
    get(obj, prop) {
      const value: unknown = Reflect.get(obj, prop, obj);
      if (typeof value !== "function") return value;
      const bound: (...args: unknown[]) => Promise<unknown> = value.bind(obj);
      if (!LOGGED_METHODS.has(prop)) return bound;
      return async (...args: unknown[]) => {
        try {
          return await bound(...args);
        } catch (err) {
          console.error(`[db] ${String(prop)} failed: ${describeDbError(err)}`);
          throw err;
        }
      };
    },
  });

const pool = url
  ? withErrorLogging(
      createPool({ uri: url, timezone: "Z", waitForConnections: true, connectionLimit: 10, flags: ["FOUND_ROWS"] }),
    )
  : null;

export const getDb = () => {
  if (!pool) throw new Error("DATABASE_URL is not set");
  return drizzle(pool, { schema, mode: "default" });
};
