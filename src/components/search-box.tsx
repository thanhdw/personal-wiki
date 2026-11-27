"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import type { SubjectMatch } from "@/db/queries/search";

const SUGGEST_DELAY_MS = 300;
const MAX_SUGGESTIONS = 6;

type SearchBoxProps = { placeholder: string; defaultValue?: string; large?: boolean };

export function SearchBox({ placeholder, defaultValue = "", large = false }: SearchBoxProps) {
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState<SubjectMatch[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!q.trim()) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        setSuggestions((await response.json()).subjects);
      } catch {
        // Why: an aborted or failed suggestion request only leaves the dropdown empty; the search page still works.
      }
    }, SUGGEST_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  const visible = open && q.trim() !== "" && suggestions.length > 0;

  return (
    <form
      className="relative w-full"
      onSubmit={(event) => {
        event.preventDefault();
        setOpen(false);
        if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
      }}
    >
      <Input
        value={q}
        placeholder={placeholder}
        aria-label={placeholder}
        className={large ? "h-12 text-base" : "h-9"}
        onChange={(event) => {
          setQ(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {visible && (
        <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-md">
          {suggestions.slice(0, MAX_SUGGESTIONS).map((s) => (
            <li key={s.slug}>
              <Link href={`/subjects/${s.slug}`} className="flex justify-between gap-2 px-3 py-2 text-sm hover:bg-muted">
                <span>{s.name}</span>
                <span className="text-muted-foreground">{s.entryCount}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
