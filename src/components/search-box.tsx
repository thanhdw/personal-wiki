"use client";

import { Combobox } from "@base-ui/react/combobox";
import { Search } from "lucide-react";
import Form from "next/form";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchSuggestions, type SubjectSuggestion } from "@/lib/suggestions";
import { cn } from "@/lib/utils";

const SUGGEST_DELAY_MS = 300;
const MAX_SUGGESTIONS = 6;

type SearchBoxProps = { label: string; placeholder: string; inputClassName?: string };

/**
 * Search input with subject suggestions as an accessible combobox.
 * Flow: typing → debounced fetch → arrow keys pick a subject → Enter opens it; Enter with none picked submits /search.
 */
export function SearchBox({ label, placeholder, inputClassName }: SearchBoxProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<{ query: string; subjects: SubjectSuggestion[] }>({ query: "", subjects: [] });
  const trimmedQuery = query.trim();

  useEffect(() => {
    if (!trimmedQuery) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setSuggestions({ query: trimmedQuery, subjects: await fetchSuggestions(trimmedQuery, controller.signal) });
      } catch (error) {
        // Why: the effect aborted it because the query changed; not a failure.
        if (controller.signal.aborted) return;
        // Why: suggestions are optional; on failure the box shows none and the form still searches.
        setSuggestions({ query: trimmedQuery, subjects: [] });
        const kind = error instanceof DOMException && error.name === "TimeoutError" ? "timeout" : "error";
        console.warn(`[SEARCH][SUGGEST] suggestion request failed kind=${kind}`, error);
      }
    }, SUGGEST_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery]);

  // Why: show only results for the text now in the box, so Enter never opens a subject from an older query.
  const items = trimmedQuery && suggestions.query === trimmedQuery ? suggestions.subjects.slice(0, MAX_SUGGESTIONS) : [];

  return (
    <Form
      action="/search"
      className="relative w-full"
      onSubmit={(event) => {
        if (!trimmedQuery) event.preventDefault();
      }}
    >
      {/* Why: the combobox adds a hidden text input, so Enter submits the form only when it has a submit button. */}
      <Combobox.Root<SubjectSuggestion>
        items={items}
        filter={null}
        value={null}
        inputValue={query}
        onInputValueChange={(value, details) => {
          // Why: picking a subject writes its name into the box; clear it so no new suggestion request starts.
          setQuery(details.reason === "item-press" ? "" : value);
        }}
        itemToStringLabel={(item) => item.name}
        onValueChange={(item) => {
          if (item) router.push(`/subjects/${item.slug}`);
        }}
      >
        <Combobox.Input
          name="q"
          aria-label={label}
          placeholder={placeholder}
          autoComplete="off"
          className={cn(
            "h-9 w-full min-w-0 rounded-lg border border-input bg-transparent py-0 pr-10 pl-2.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30",
            inputClassName,
          )}
        />
        <button
          type="submit"
          aria-label={label}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <Search className="size-4" aria-hidden />
        </button>
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={4} className="z-40 w-(--anchor-width)">
            <Combobox.Popup className="overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-md data-empty:hidden">
              <Combobox.List>
                {(item: SubjectSuggestion) => (
                  <Combobox.Item
                    key={item.slug}
                    value={item}
                    className="flex cursor-pointer justify-between gap-2 px-3 py-2 text-sm data-highlighted:bg-muted"
                  >
                    <span>{item.name}</span>
                    <span className="text-muted-foreground">{item.entryCount}</span>
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    </Form>
  );
}
