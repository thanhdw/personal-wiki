import { createHash } from "node:crypto";

export function normalizeText(text: string): string {
  return text
    .normalize("NFC")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .join("\n")
    .trim();
}

/** Identity of an entry across imports. Rule: excludes subject name so renaming or merging a subject keeps the entry. */
export function contentHash(sourceKey: string, section: string, batchLabel: string, text: string): string {
  return createHash("sha256")
    .update([sourceKey, section, batchLabel, normalizeText(text)].join("\n"))
    .digest("hex");
}
