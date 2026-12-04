import { Boxes } from "lucide-react";

export function BrandMark() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-8 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg bg-primary-foreground text-primary"
    >
      <Boxes className="size-4" />
      <span className="flex h-0.5 w-4">
        <span className="w-3 bg-brand-secondary" />
        <span className="w-1 bg-brand-accent" />
      </span>
    </span>
  );
}
