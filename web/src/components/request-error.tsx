import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CircleAlert } from "lucide-react";

export function RequestError({
  title,
  onRetry,
  className,
}: { title: string; onRetry: () => void; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4", className)}>
      <p role="alert" className="flex min-w-0 items-center gap-2 text-sm font-medium">
        <CircleAlert className="size-4 shrink-0 text-destructive" aria-hidden="true" />
        {title}
      </p>
      <Button onClick={onRetry} variant="outline" size="sm" type="button">
        重试
      </Button>
    </div>
  );
}
