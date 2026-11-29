import type { SnippetSegment } from "@/lib/highlight";

export function Snippet({ segments }: { segments: readonly SnippetSegment[] }) {
  return (
    <p className="whitespace-pre-line text-base leading-7">
      {segments.map((segment, index) =>
        segment.isMatch ? (
          <mark key={index} className="rounded-sm bg-highlight px-0.5 text-inherit">
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </p>
  );
}
