const CARD_COUNT = 4;

export function PageSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="animate-pulse space-y-4">
      <div className="h-7 w-1/3 rounded-md bg-muted" />
      <div className="h-4 w-1/2 rounded-md bg-muted" />
      {Array.from({ length: CARD_COUNT }, (_, i) => (
        <div key={i} className="h-24 rounded-xl bg-muted" />
      ))}
    </div>
  );
}
