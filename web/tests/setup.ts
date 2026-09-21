import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// vitest 未开 globals, 需显式注册每个测试后的 DOM 清理, 避免渲染残留互相污染。
afterEach(() => {
  cleanup();
});

// jsdom 缺的浏览器 API, 直接赋值而不是 vi.stubGlobal(测试里的 unstubAllGlobals 会把桩撤掉):
// - ResizeObserver: Radix 组件挂载时用到
// - matchMedia: 侧边栏 useIsMobile
// - scrollIntoView: cmdk 高亮项滚动
class ResizeObserverStub {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= ResizeObserverStub;

if (typeof window !== "undefined") {
  window.matchMedia ??= (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }) as MediaQueryList;
  window.HTMLElement.prototype.scrollIntoView ??= vi.fn();
}
