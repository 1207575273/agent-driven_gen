import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// 端口优先用 dev 编排脚本(scripts/dev.mjs)通过 env 注入; 单独起前端时回退 ports.json。
const here = path.dirname(fileURLToPath(import.meta.url));
const ports = JSON.parse(readFileSync(path.resolve(here, "../ports.json"), "utf8"));
const webPort = Number(process.env.WEB_PORT) || ports.web;
const serverPort = Number(process.env.SERVER_PORT) || ports.server;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // shadcn 约定的 "@/" 别名, 与 tsconfig.paths 保持一致
    alias: { "@": path.resolve(here, "src") },
  },
  server: {
    port: webPort,
    // 端口已由 dev.mjs 校验空闲, 固定用它, 不再自动跳
    strictPort: true,
    proxy: {
      "/api": `http://localhost:${serverPort}`,
    },
  },
  build: {
    // 构建产物输出到 server/static 目录, 由 FastAPI 一并托管。
    outDir: "../server/static",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // 第三方库按族拆 chunk: 业务代码改动不会让用户重新下载 react / radix 这些长期不变的包;
        // feature 页面本身在 routes.tsx 里 React.lazy 按路由拆分。
        manualChunks(id) {
          if (!id.includes("node_modules")) {
            return undefined;
          }
          if (
            /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(
              id,
            )
          ) {
            return "vendor-react";
          }
          // cmdk 内部依赖 @radix-ui/react-dialog, 与 radix 放一起, 否则 vendor 与 vendor-radix 互相引用成环
          if (
            id.includes("/node_modules/radix-ui") ||
            id.includes("/node_modules/@radix-ui") ||
            id.includes("/node_modules/cmdk")
          ) {
            return "vendor-radix";
          }
          // recharts 及其 d3 依赖只有工作台用到, 单独拆开, 其他页面不用背这一块
          if (
            /[\\/]node_modules[\\/](recharts|d3-[a-z-]+|victory-vendor|internmap|delaunator|robust-predicates)[\\/]/.test(
              id,
            )
          ) {
            return "vendor-charts";
          }
          if (id.includes("/node_modules/@tanstack/")) {
            return "vendor-tanstack";
          }
          if (/[\\/]node_modules[\\/](react-hook-form|@hookform|zod)[\\/]/.test(id)) {
            return "vendor-form";
          }
          return "vendor";
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
  },
});
