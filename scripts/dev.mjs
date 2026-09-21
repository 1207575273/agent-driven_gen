#!/usr/bin/env node
// 本地开发编排: 读 ports.json -> 校验端口空闲 -> 起 server + web。
// 端口各一个, 被占用直接报错(pnpm stop 可清理残留进程), 不做候选探测。
// 纯 Node 内置模块, 零第三方依赖。

import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import net from "node:net";
import { platform } from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function isPortFree(port) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(false));
    probe.once("listening", () => probe.close(() => resolve(true)));
    probe.listen(port, "127.0.0.1");
  });
}

async function assertFree(label, port) {
  if (await isPortFree(port)) {
    return;
  }
  console.error(`[ports] ${label} 端口 ${port} 被占用。先执行 pnpm stop 清理, 或改 ports.json。`);
  process.exit(1);
}

const cfg = JSON.parse(readFileSync(path.join(ROOT, "ports.json"), "utf8"));
await assertFree("server", cfg.server);
await assertFree("web", cfg.web);
console.log(`[ports] server -> http://localhost:${cfg.server}  web -> http://localhost:${cfg.web}`);

const children = [];
let shuttingDown = false;

function killChild(child) {
  if (child.killed || child.pid == null) {
    return;
  }
  if (platform() === "win32") {
    // Windows 下需连子进程树一起杀, 否则 uvicorn/vite 会残留
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGINT");
  }
}

function shutdown(code) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  for (const child of children) {
    killChild(child);
  }
  process.exit(code);
}

function run(command, extraEnv) {
  const child = spawn(command, {
    cwd: ROOT,
    stdio: "inherit",
    shell: true,
    env: { ...process.env, ...extraEnv },
  });
  child.on("exit", (code) => shutdown(code ?? 0));
  children.push(child);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

// 开发 profile: 读 server/config/application-dev.yaml(见 app/platform/config.py)
run(`uv run --directory server uvicorn app.main:app --reload --port ${cfg.server}`, {
  APP_PROFILE: process.env.APP_PROFILE ?? "dev",
});
run("pnpm --filter web dev", {
  WEB_PORT: String(cfg.web),
  SERVER_PORT: String(cfg.server),
});
