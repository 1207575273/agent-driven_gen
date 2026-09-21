import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// 头像占位: 取显示名前两个字符(中文取一个)。
export function initials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return "?";
  }
  return /^[一-龥]/.test(trimmed) ? trimmed.slice(0, 1) : trimmed.slice(0, 2).toUpperCase();
}

// 分页页码序列: 1 ... 4 5 6 ... 20 的形态, 最多展示 7 个位置。
export function getPageNumbers(currentPage: number, totalPages: number): (number | "...")[] {
  const MAX_VISIBLE = 7;
  if (totalPages <= MAX_VISIBLE) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const pages: (number | "...")[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) {
    pages.push("...");
  }
  for (let page = start; page <= end; page += 1) {
    pages.push(page);
  }
  if (end < totalPages - 1) {
    pages.push("...");
  }
  pages.push(totalPages);
  return pages;
}
