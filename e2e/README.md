# e2e/ 端到端测试(Playwright, 按需启用)

单元 / 接口 / 契约测试已经覆盖大部分回归, E2E 只放跨页面的关键用户旅程, 精而不滥。

启用:

```bash
pnpm add -D -w @playwright/test && npx playwright install
```

约定:

- 文件 `*.spec.ts` 放在本目录, 页面对象放 `e2e/pages/`。
- 被测环境用 `pnpm dev`(8911)或 `pnpm build && pnpm start`(8901, 生产同源), baseURL 读 `ports.json`。
- 定位用 role / label, 断言用 web-first(`expect(...).toBeVisible()`), 禁硬 sleep, 失败留 trace。
