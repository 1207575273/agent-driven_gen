#!/usr/bin/env node
// 契约生成: 后端导出 openapi.json -> 前端用 openapi-typescript 生成 src/client/schema.d.ts。
// 后端改了 DTO / 路由后跑一次: pnpm gen:api。前端不手写任何接口类型。

import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVER = path.join(ROOT, "server");
const OPENAPI_JSON = path.join(ROOT, "web", "openapi.json");

const exportScript = [
  "import json, os",
  "os.environ.setdefault('APP_PROFILE', 'test')",
  "from app.main import app",
  // newline='\\n': Windows 文本模式默认写 CRLF, 会让 Biome / git 报整文件差异
  `json.dump(app.openapi(), open(r'${OPENAPI_JSON}', 'w', encoding='utf-8', newline='\\n'), ensure_ascii=False, indent=2)`,
].join("; ");

console.log("[gen-api] 导出 openapi.json ...");
execSync(`uv run python -c "${exportScript}"`, { cwd: SERVER, stdio: "inherit" });

console.log("[gen-api] 生成 web/src/client/schema.d.ts ...");
execSync("pnpm --filter web gen:api", { cwd: ROOT, stdio: "inherit" });

console.log("[gen-api] [PASS] 契约已同步");
