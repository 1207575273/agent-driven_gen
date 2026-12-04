# deploy/Dockerfile —— 多阶段构建, 同源单进程(一个容器跑完前端 + API)
#
# 构建(在仓库根执行, 上下文是根目录): docker build -f deploy/Dockerfile -t ddd-base .
# 运行: docker run -p 8901:8901 -v app-data:/app/server/data ddd-base
# 推荐用 pnpm deploy:up(见 deploy/docker-compose.yml); 忽略规则在 deploy/Dockerfile.dockerignore

# ---- Stage 1: 构建前端 ----
FROM node:24.22.3-alpine AS frontend
RUN corepack enable pnpm
WORKDIR /build

# 先拷依赖描述(利用 Docker 层缓存)
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY web/package.json ./web/
RUN pnpm install --frozen-lockfile

# 拷源码 + 端口配置(vite.config.ts 读 ports.json), 构建
COPY web/ ./web/
COPY ports.json ./
RUN pnpm --filter web build

# ---- Stage 2: 运行时(同源单进程) ----
FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim AS runtime
ENV UV_LINK_MODE=copy
WORKDIR /app/server

# 先拷依赖描述(利用缓存), 跳过 dev 依赖(ruff/mypy/pytest)
COPY server/pyproject.toml server/uv.lock ./
RUN uv sync --no-dev

# 拷后端源码
COPY server/ ./

# 拷前端构建产物(web 的 vite outDir 是 ../server/static)
COPY --from=frontend /build/server/static ./static

# SQLite 数据持久化目录(docker volume 挂载)
RUN mkdir -p data logs

# 生产 profile: 读 config/application-prod.yaml(库落 data/, 关 docs / SQL 回显); 细项用环境变量覆盖
ENV APP_PROFILE=prod

EXPOSE 8901

# Alembic 迁移在 lifespan 自动跑, 无需额外命令
CMD ["uv", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8901"]
