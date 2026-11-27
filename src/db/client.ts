import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export function createDb(url: string) {
  const sql = postgres(url, { max: 5, connect_timeout: 10 });
  return { db: drizzle(sql, { schema, casing: "snake_case" }), sql };
}

export type Db = ReturnType<typeof createDb>["db"];

const globalForDb = globalThis as unknown as { kb?: ReturnType<typeof createDb> };
const connection = globalForDb.kb ?? createDb(process.env.DATABASE_URL!);
if (process.env.NODE_ENV !== "production") globalForDb.kb = connection;

export const db = connection.db;
export const sql = connection.sql;
