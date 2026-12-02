---
name: project-lifecycle
description: 'Use when the user asks to start or stop this repository''s local development app, open it for a preview, or diagnose why pnpm dev or pnpm stop cannot run. 触发词：启动项目、跑起来、本地预览、停止项目、关掉服务。'
---

# 项目启停

从当前仓库根目录读取 `.claude/skills/project-lifecycle/SKILL.md` 的全文，再按其中的 `start` 或 `stop` 流程处理用户请求。这里仅用于 Codex 发现技能，启停规则以该文件为唯一来源。

如果规则文件缺失或不可读，报告问题并停下，不自行下载依赖或按端口结束进程。
