import { vi } from "vitest";
import { jsonResponse } from "./utils";

export interface RecordedCall {
  method: string;
  path: string;
  // 查询串(服务端分页 / 过滤 / 排序契约靠它断言), 多值参数用 getAll
  query: URLSearchParams;
  body: unknown;
  headers: Headers;
}

export type RouteHandler = (call: RecordedCall) => Response | undefined;

// 按 "METHOD /path" 路由的 fetch 桩: 记录每次调用(方法 / 路径 / 解析后的 JSON body / 头), 便于断言请求契约。
// 未匹配的路由返回 404, 让漏配的接口在测试里直接暴露而不是静默通过。
export function mockFetch(routes: Record<string, (call: RecordedCall) => unknown>) {
  const calls: RecordedCall[] = [];
  const fetchStub = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      const text = await request.clone().text();
      const call: RecordedCall = {
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        body: text ? JSON.parse(text) : null,
        headers: request.headers,
      };
      calls.push(call);
      const handler = routes[`${call.method} ${call.path}`];
      if (!handler) {
        return jsonResponse(
          { detail: `未桩的路由 ${call.method} ${call.path}`, code: "not_found" },
          404,
        );
      }
      const result = await handler(call);
      return result instanceof Response ? result : jsonResponse(result);
    },
  );
  vi.stubGlobal("fetch", fetchStub);
  return {
    calls,
    find: (method: string, path: string) =>
      calls.find((call) => call.method === method && call.path === path),
    filter: (method: string, path: string) =>
      calls.filter((call) => call.method === method && call.path === path),
    // 最近一次命中的调用: 表格状态变化后断言"最新请求"用
    last: (method: string, path: string) =>
      calls.filter((call) => call.method === method && call.path === path).at(-1),
  };
}
