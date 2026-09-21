import { useSyncExternalStore } from "react";

// 访问令牌的唯一存放处: localStorage + 内存订阅。
// 放在 lib 而不是 feature, 因为 api 客户端中间件(lib/api.ts)也要读它, lib 不能反向依赖 feature。

const STORAGE_KEY = "ddd-base.access_token";
const listeners = new Set<() => void>();

function readStorage(): string | null {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    // 隐私模式 / 禁用存储时按未登录处理
    return null;
  }
}

let current: string | null = readStorage();

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

export const authToken = {
  get(): string | null {
    return current;
  },
  set(token: string): void {
    current = token;
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, token);
    } catch {
      // 存不进去也保留内存态, 本次会话仍可用
    }
    notify();
  },
  clear(): void {
    current = null;
    try {
      globalThis.localStorage?.removeItem(STORAGE_KEY);
    } catch {
      // 同上
    }
    notify();
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

// 组件里用它拿到"当前是否持有令牌", 令牌变化(登录 / 退出 / 401 清除)会触发重渲染。
export function useAuthToken(): string | null {
  return useSyncExternalStore(authToken.subscribe, authToken.get, authToken.get);
}
