import "dotenv/config";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { createDb } from "../src/db/client";
import { articleBundleSchema } from "../src/import/article-bundle-schema";
import { importArticles } from "../src/import/import-articles";

/** Files to import: the file itself, or every .json directly inside the folder. */
function listFiles(target: string): string[] {
  if (!statSync(target).isDirectory()) return [target];
  return readdirSync(target).filter((name) => name.endsWith(".json")).toSorted().map((name) => join(target, name));
}

async function main() {
  const args = process.argv.slice(2);
  const target = args.find((a) => !a.startsWith("--"));
  if (!target) throw new Error("Usage: npm run kb:import-articles -- <file.json|folder> [--dry-run]");
  const dryRun = args.includes("--dry-run");
  const { db, sql } = createDb(process.env.DATABASE_URL!);
  try {
    for (const file of listFiles(target)) {
      const bundle = articleBundleSchema.parse(JSON.parse(readFileSync(file, "utf8")));
      const stats = await importArticles(db, bundle, { dryRun, articleFile: basename(file) });
      console.log(`${dryRun ? "Dry run (nothing written)" : "Imported"}: ${file}`);
      console.table(stats);
    }
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
