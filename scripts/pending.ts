import "dotenv/config";
import { createDb } from "../src/db/client";
import { getSubject } from "../src/db/queries/browse";
import { listPendingEntries, listPendingSubjects } from "../src/db/queries/reviews";

/** Prints subjects with unreviewed entries, or with --subject <slug> the unreviewed entries of one subject. */
async function main() {
  const args = process.argv.slice(2);
  const flag = args.indexOf("--subject");
  const subjectSlug = flag >= 0 ? args[flag + 1] : undefined;
  if (flag >= 0 && !subjectSlug) throw new Error("Usage: npm run kb:pending -- [--subject <slug>]");
  const { db, sql } = createDb(process.env.DATABASE_URL!);
  try {
    if (subjectSlug) {
      if (!(await getSubject(db, subjectSlug))) throw new Error(`Unknown subject: ${subjectSlug}`);
      const pending = await listPendingEntries(db, subjectSlug);
      for (const e of pending) {
        console.log(`## ${e.hash} · ${e.section} · ${e.batchLabel} · ${e.periodYear ?? "?"}\n${e.originalText}\n`);
      }
      console.log(`${pending.length} pending entries`);
    } else {
      console.table(await listPendingSubjects(db));
    }
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
