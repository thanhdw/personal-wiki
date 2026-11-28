import type { SnippetSegment } from "@/lib/highlight";

export function Snippet({ segments }: { segments: readonly SnippetSegment[] }) {
  return (
    <p className="whitespace-pre-line text-sm">
      {segments.map((segment, index) =>
        segment.isMatch ? (
          <mark key={index} className="rounded bg-yellow-200 px-0.5 dark:bg-yellow-700 dark:text-foreground">
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </p>
  );
}
