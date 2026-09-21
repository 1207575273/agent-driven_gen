import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// shadcn 约定的类名合并: clsx 处理条件类, tailwind-merge 消解冲突的工具类。
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
