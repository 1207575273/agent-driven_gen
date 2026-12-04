import { Button } from "@/components/ui/button";
import { useSearch } from "@/context/search-provider";
import { cn } from "@/lib/utils";
import { SearchIcon } from "lucide-react";

export function Search({
  className,
  placeholder = "搜索页面或操作",
}: { className?: string; placeholder?: string }) {
  const { setOpen } = useSearch();
  return (
    <Button
      variant="ghost"
      type="button"
      aria-label={placeholder}
      aria-haspopup="dialog"
      className={cn(
        "h-9 w-9 px-0 font-normal text-muted-foreground @xl/content:w-52 @xl/content:justify-start @xl/content:border @xl/content:bg-background @xl/content:px-2.5 @xl/content:hover:bg-accent",
        className,
      )}
      onClick={() => setOpen(true)}
    >
      <SearchIcon aria-hidden="true" />
      <span className="hidden @xl/content:inline">{placeholder}</span>
      <kbd className="ms-auto hidden rounded border px-1.5 text-xs @xl/content:inline">Ctrl K</kbd>
    </Button>
  );
}
