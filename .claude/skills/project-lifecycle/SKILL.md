---
name: project-lifecycle
description: 'Use when the user asks to start or stop this repository''s local development app, open it for a preview, or diagnose why pnpm dev or pnpm stop cannot run. 触发词：启动项目、跑起来、本地预览、停止项目、关掉服务。'
---

# 项目启停

只操作当前仓库的本地开发服务。用户要求启停，不等于同意下载或安装依赖，也不等于同意终止其他程序。

| 调用 | 操作 |
|---|---|
| `/project-lifecycle start` | 检查工具和依赖，后台启动，验证页面与接口 |
| `/project-lifecycle stop` | 只停止归属已确认的进程，核实端口是否释放 |

不带参数时从用户请求判断；没有明确操作时再询问。先定位仓库根目录，从 `ports.json` 读取端口；入口和工具版本以 `package.json`、`server/pyproject.toml`、锁文件及 `README.md` 为准。不要改端口、改配置、清库或转为 Docker/生产模式来绕过问题。

## 启动

1. **先看端口。** 如果两端已由当前仓库监听且页面和健康接口正常，直接报告已运行，不检查无关的安装项。发现端口冲突、归属不明或只剩一端时，报告端口和已知进程信息，不杀进程，也不重复启动。
2. **只读检查。** 用 `command -v` 检查 Node.js、pnpm、uv。pnpm 版本对照 `packageManager`，Node 版本对照 CI 和锁文件中的 `engines`，不要只看 README 的最低版本。为禁用 pnpm/Corepack 自动下载和从缓存自动修复依赖，在执行任何未获安装授权的 pnpm 命令前，在同一个 Bash 调用中设定：

   ```bash
   export COREPACK_ENABLE_NETWORK=0 npm_config_manage_package_manager_versions=false
   export npm_config_offline=true npm_config_verify_deps_before_run=error
   ```

   - 前端：`pnpm --filter web list --depth 0 --json`，将输出与 `web/package.json` 的依赖和开发依赖对照。检查本地 Vite 入口及已安装锁文件（默认 `node_modules/.pnpm/lock.yaml`）的 `web` importer 是否与根锁文件匹配。无法确认时报告具体问题，不用 `install` 探测。
   - 后端：`uv sync --locked --check --offline --no-python-downloads --directory server`。保留 `--check`，它只判断 Python 环境是否就绪；缺解释器、环境不同步和配置错误按实际输出区分。
3. **有缺项就停在这里。** 汇报缺失或版本不符的项、看到的证据，以及要执行的命令和影响。前端建议 `pnpm install --frozen-lockfile`，后端建议 `uv sync --locked --directory server`；若缺 Node.js、pnpm、uv 或 Python，先给出对应工具及所需版本。不装可选浏览器、Docker 或与本次启停无关的工具。等用户明确同意哪项再执行那项，然后重做预检。即使缓存中有包，也不擅自安装；`npx`、`pnpm dlx` 和不带 `--check` 的 `uv sync` 都不是检查手段。
4. **后台启动。** 保持上面的 pnpm/Corepack 环境变量，执行下列命令并记录本次任务标识和日志。`pnpm dev` 内部会调用 `uv run`，因此预检通过也必须禁用隐式同步及下载：

   ```bash
   APP_PROFILE=dev UV_NO_SYNC=1 UV_FROZEN=1 UV_OFFLINE=1 UV_PYTHON_DOWNLOADS=never pnpm dev
   ```

5. **验证访问。** 读取启动日志，限时等候就绪。用 `curl --noproxy '*' -fsS --max-time 5` 检查 `http://localhost:<web>/`、`http://127.0.0.1:<server>/api/v1/health` 和 `http://localhost:<web>/api/v1/health`。三条都须返回 HTTP 200；首页应有 `web/index.html` 的应用入口，两条健康响应须有 `status: ok`、`profile: dev`。通过后报告前端地址和后端状态；启动失败或超时，报告日志中的错误和任务状态。只验证 HTTP 时，不声称已验证浏览器渲染。

## 停止

1. 优先使用本技能启动时记录且仍能确认属于当前仓库的后台任务句柄。无句柄时，只读查 `ports.json` 对应的监听 PID、命令行和父进程：Windows 用 `netstat -ano` 或 `Get-NetTCPConnection`，进程信息用 `Get-CimInstance Win32_Process`；Linux/macOS 用 `lsof -nP -iTCP:<port> -sTCP:LISTEN` 和 `ps`，必要时核对进程工作目录。端口相同、健康响应相同或进程名叫 `node`/`python` 均不是归属证据。
2. 对已确认的项目任务发出停止请求；按 PID 停止前，重新核实监听与进程身份，优先正常退出。只对已核实的目标发送信号，不直接运行会按端口重新枚举并杀进程的 `pnpm stop`，也不沿未知进程树批量结束任务。无法核实归属或缺少必要的系统查询工具时，报告受影响的端口和缺项，等待用户决定；不要为停止安装 Node.js、pnpm 或应用依赖。
3. 重新枚举两个端口的监听状态。无监听就报告已停止（本来就无监听则报告未运行）；有残留则说明项目是否仍在运行，并单列未触碰的其他进程。不要仅凭 `pnpm stop` 的输出或 HTTP 不响应判断端口已释放。

**示例**：用户说“快跑起来”，检查发现前端未安装、后端环境正常。回答“前端依赖缺失，尚未运行安装或启动。建议从仓库根执行 `pnpm install --frozen-lockfile`；是否同意？” 等答复后继续。
