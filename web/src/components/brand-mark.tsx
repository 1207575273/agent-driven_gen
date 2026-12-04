import { cn } from "@/lib/utils";
import { Boxes } from "lucide-react";

const D_OUTLINE = "M0 0h92a80 80 0 0 1 0 160H0ZM36 34v92h56a46 46 0 0 0 0-92Z";

export function BrandDrawing({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 340 280" className={className}>
      <g fill="none" className="stroke-shell-line" strokeWidth="1">
        <path d="m4 225 94 47 236-118M4 194l154 77 176-88M4 163l216 108 114-57M38 148l243 122" />
        <path d="M20 98v107m160-189v94m92-47v93" strokeDasharray="3 5" />
      </g>
      <g fillRule="evenodd" strokeLinejoin="round" className="stroke-[6] md:stroke-[2.5]">
        <path
          d={D_OUTLINE}
          transform="matrix(1 .5 -1 .5 180 112)"
          className="fill-shell-raised stroke-brand-accent"
        />
        <path
          d={D_OUTLINE}
          transform="matrix(1 .5 -1 .5 180 65)"
          className="fill-shell-raised stroke-brand-secondary"
        />
        <path
          d={D_OUTLINE}
          transform="matrix(1 .5 -1 .5 180 18)"
          className="fill-shell-raised stroke-primary"
        />
      </g>
    </svg>
  );
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid size-9 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground",
        className,
      )}
    >
      <Boxes className="size-5" />
    </span>
  );
}
