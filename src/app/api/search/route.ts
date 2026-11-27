import { db } from "@/db/client";
import { searchEntries, searchSubjects } from "@/db/queries/search";

const SUGGESTION_HITS = 10;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = params.get("q") ?? "";
  const filters = {
    domain: params.get("domain") || undefined,
    section: params.get("section") || undefined,
    year: Number(params.get("year")) || undefined,
  };
  const [subjects, hits] = await Promise.all([searchSubjects(db, q), searchEntries(db, q, filters, SUGGESTION_HITS)]);
  return Response.json({ subjects, hits });
}
