import type { components, paths } from "@/client/schema";
import { authToken } from "@/lib/auth-token";
import createClient from "openapi-fetch";

// 类型全部来自 openapi 生成的 schema.d.ts(pnpm gen:api), 前端不手写任何接口类型。
export type Schemas = components["schemas"];

// 后端错误体: 业务异常 {detail: string, code: string}; 校验失败(422) detail 为数组。
interface ErrorBody {
  detail?: unknown;
  code?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail: string;

  constructor(status: number, body: ErrorBody | undefined) {
    const detail = formatDetail(body?.detail);
    super(`API ${status}: ${detail}`);
    this.name = "ApiError";
    this.status = status;
    this.code = body?.code ?? (status === 422 ? "validation_error" : "http_error");
    this.detail = detail;
  }
}

function formatDetail(detail: unknown): string {
  if (typeof detail === "string") {
    return detail;
  }
  if (Array.isArray(detail)) {
    // FastAPI 422: [{loc, msg, type}]
    return detail
      .map((item) => {
        const entry = item as { loc?: unknown[]; msg?: string };
        const location = Array.isArray(entry.loc) ? entry.loc.slice(1).join(".") : "";
        return location ? `${location}: ${entry.msg ?? ""}` : (entry.msg ?? "");
      })
      .join("; ");
  }
  return "请求失败";
}

export function describeError(error: unknown): string {
  return error instanceof ApiError ? error.detail : "请求失败";
}

const LOGIN_PATH = "/api/v1/auth/login";

// 同源: 开发由 vite 代理 /api, 生产由后端托管。用 origin 拼绝对地址, 因为 openapi-fetch
// 内部构造 Request 对象, 在 Node / jsdom(测试)下相对路径会被判为非法 URL。
export const api = createClient<paths>({
  baseUrl: typeof window === "undefined" ? "" : window.location.origin,
  // 调用时才取 globalThis.fetch, 而不是 createClient 时捕获: 测试里 stub fetch 才能生效。
  fetch: (request) => globalThis.fetch(request),
});

// 认证中间件: 出站自动带 Bearer; 入站 401 清令牌(登录接口本身的 401 是密码错, 不清)。
// 令牌一清, RequireAuth 订阅到变化就会把用户送回 /login, 不在这里直接改 location。
api.use({
  onRequest({ request }) {
    const token = authToken.get();
    if (token && !request.headers.has("Authorization")) {
      request.headers.set("Authorization", `Bearer ${token}`);
    }
    return request;
  },
  onResponse({ request, response }) {
    if (response.status === 401 && new URL(request.url).pathname !== LOGIN_PATH) {
      authToken.clear();
    }
    return response;
  },
});

// openapi-fetch 返回 {data, error, response}; 统一在这里把 error 变成抛出的 ApiError,
// React Query 侧就只需要处理成功值。
export function unwrap<T>(result: {
  data?: T;
  error?: unknown;
  response: Response;
}): T {
  if (result.error !== undefined || !result.response.ok) {
    throw new ApiError(result.response.status, result.error as ErrorBody | undefined);
  }
  return result.data as T;
}
