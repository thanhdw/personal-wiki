import "dotenv/config";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "../src/db/client";

async function main() {
  const { db, sql } = createDb(process.env.TEST_DATABASE_URL!);
  await migrate(db, { migrationsFolder: "./drizzle" });
  await sql.end();
  console.log("test database migrated");
}

main();
