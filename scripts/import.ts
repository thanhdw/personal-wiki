import "dotenv/config";
import { readFileSync } from "node:fs";
import { createDb } from "../src/db/client";
import { bundleSchema } from "../src/import/bundle-schema";
import { importBundle } from "../src/import/import-bundle";

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith("--"));
  if (!file) throw new Error("Usage: npm run kb:import -- <bundle.json> [--dry-run]");
  const dryRun = args.includes("--dry-run");
  const bundle = bundleSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  const { db, sql } = createDb(process.env.DATABASE_URL!);
  try {
    const stats = await importBundle(db, bundle, { dryRun, bundleFile: file });
    console.log(dryRun ? "Dry run (nothing written):" : "Imported:");
    console.table(stats);
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
