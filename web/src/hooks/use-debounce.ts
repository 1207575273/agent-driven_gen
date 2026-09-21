import { useEffect, useState } from "react";

export const SEARCH_DEBOUNCE_MS = 300;

// 值防抖: 输入停下 delay 毫秒后才把最新值透出, 用于搜索框 -> 服务端查询。
export function useDebouncedValue<T>(value: T, delay = SEARCH_DEBOUNCE_MS): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
