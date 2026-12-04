import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { Column } from "@tanstack/react-table";
import { Check, PlusCircle } from "lucide-react";
import type { FacetOption } from "./toolbar";

const MAX_INLINE_BADGES = 2;

interface DataTableFacetedFilterProps<TData, TValue> {
  column: Column<TData, TValue>;
  title: string;
  options: FacetOption[];
}

// 多面筛选: 虚线按钮 + 弹出可搜索的多选列表, 每项右侧显示命中数量。
export function DataTableFacetedFilter<TData, TValue>({
  column,
  title,
  options,
}: DataTableFacetedFilterProps<TData, TValue>) {
  const facets = column.getFacetedUniqueValues();
  const selectedValues = new Set((column.getFilterValue() as string[] | undefined) ?? []);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "h-10 max-w-full bg-card shadow-none dark:bg-card",
            selectedValues.size > 0 &&
              "border-primary-emphasis bg-primary-subtle text-primary-emphasis dark:border-primary-emphasis dark:bg-primary-subtle",
          )}
          aria-label={`按${title}筛选`}
        >
          <PlusCircle className="size-4" />
          {title}
          {selectedValues.size > 0 && (
            <>
              <Separator orientation="vertical" className="mx-1 h-4" />
              <Badge variant="secondary" className="rounded-sm px-1 font-normal @2xl/table:hidden">
                {selectedValues.size}
              </Badge>
              <div className="hidden min-w-0 gap-1 @2xl/table:flex">
                {selectedValues.size > MAX_INLINE_BADGES || options.length === 0 ? (
                  <Badge variant="secondary" className="rounded-sm px-1 font-normal">
                    已选 {selectedValues.size} 项
                  </Badge>
                ) : (
                  options
                    .filter((option) => selectedValues.has(option.value))
                    .map((option) => (
                      <Badge
                        key={option.value}
                        variant="secondary"
                        className="min-w-0 shrink rounded-sm px-1 font-normal"
                      >
                        <span className="max-w-28 truncate" title={option.label}>
                          {option.label}
                        </span>
                      </Badge>
                    ))
                )}
              </div>
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0" align="start">
        <Command>
          <CommandInput placeholder={title} />
          <CommandList>
            <CommandEmpty>没有匹配项。</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const isSelected = selectedValues.has(option.value);
                return (
                  <CommandItem
                    key={option.value}
                    className="items-start"
                    aria-label={isSelected ? `${option.label}，已选` : option.label}
                    onSelect={() => {
                      if (isSelected) {
                        selectedValues.delete(option.value);
                      } else {
                        selectedValues.add(option.value);
                      }
                      const values = Array.from(selectedValues);
                      column.setFilterValue(values.length ? values : undefined);
                    }}
                  >
                    <div
                      className={cn(
                        "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-sm border",
                        isSelected
                          ? "border-primary-emphasis bg-primary text-primary-foreground"
                          : "border-input [&_svg]:invisible",
                      )}
                    >
                      <Check className="size-4" />
                    </div>
                    {option.icon && <option.icon className="size-4 text-muted-foreground" />}
                    <span className="min-w-0 [overflow-wrap:anywhere]">{option.label}</span>
                    {facets.get(option.value) !== undefined && (
                      <span className="ms-auto flex h-4 w-4 items-center justify-center font-mono text-xs">
                        {facets.get(option.value)}
                      </span>
                    )}
                  </CommandItem>
                );
              })}
            </CommandGroup>
            {selectedValues.size > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem
                    onSelect={() => column.setFilterValue(undefined)}
                    className="justify-center text-center"
                  >
                    清除筛选
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
