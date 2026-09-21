import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// vitest 未开 globals, 需显式注册每个测试后的 DOM 清理, 避免渲染残留互相污染。
afterEach(() => {
  cleanup();
});

// jsdom 没有 ResizeObserver, Radix(Checkbox / Switch 的 useSize)在挂载时会用到; 给一个空实现。
// 直接赋值而不是 vi.stubGlobal: 测试里的 vi.unstubAllGlobals() 会把 stubGlobal 的桩一并撤掉。
class ResizeObserverStub {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= ResizeObserverStub;
