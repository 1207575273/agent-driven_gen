import { Button } from "@/components/ui/button";
import { useSearch } from "@/context/search-provider";
import { cn } from "@/lib/utils";
import { SearchIcon } from "lucide-react";

// Header 里的搜索入口: 看起来像输入框, 点击打开命令面板, 右侧提示快捷键。
export function Search({
  className,
  placeholder = "搜索页面或操作",
}: { className?: string; placeholder?: string }) {
  const { setOpen } = useSearch();
  return (
    <Button
      variant="outline"
      className={cn(
        "group relative h-8 w-full flex-1 justify-start rounded-md bg-muted/25 text-sm font-normal text-muted-foreground shadow-none hover:bg-accent sm:w-40 sm:pe-12 md:flex-none lg:w-52 xl:w-64",
        className,
      )}
      onClick={() => setOpen(true)}
    >
      <SearchIcon
        aria-hidden="true"
        className="absolute start-1.5 top-1/2 -translate-y-1/2"
        size={16}
      />
      <span className="ms-4">{placeholder}</span>
      <kbd className="pointer-events-none absolute end-[0.3rem] top-[0.3rem] hidden h-5 items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium select-none group-hover:bg-accent sm:flex">
        Ctrl K
      </kbd>
    </Button>
  );
}
