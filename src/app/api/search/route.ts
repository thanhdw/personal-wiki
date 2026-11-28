import { db } from "@/db/client";
import { searchSubjects } from "@/db/queries/search";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  const subjects = await searchSubjects(db, query);
  return Response.json({ subjects: subjects.map(({ slug, name, entryCount }) => ({ slug, name, entryCount })) });
}
