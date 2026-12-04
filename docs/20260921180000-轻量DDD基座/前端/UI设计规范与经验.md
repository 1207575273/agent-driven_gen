# UI 设计规范与经验(从高星开源项目学来的)

- 定位: 本基座前端的**审美与交互底线**。写任何页面前先读这里; frontend-engineer agent 强制遵循。
- 来源: 2026-09-21 对以下项目的逐文件研究, 不是凭空总结。

| 项目 | 看什么 | 学到什么 |
|---|---|---|
| satnaing/shadcn-admin(Vite + React, shadcn 后台模板第一名) | `components/layout/*`、`components/data-table/*`、`features/users/*`、`styles/theme.css` | 应用壳、产品级数据表、feature 内部文件拆分、oklch 主题 token |
| Kiranism/next-shadcn-dashboard-starter(自称 AI-friendly) | 目录结构、`components/kbar`、`config/nav-config.ts`、`styles/themes/*` | 命令面板、导航按权限配置化、多主题文件、feature 目录 |
| shadcn/ui blocks(sidebar-07、login-03/04、dashboard-01) | 官方块 | 官方就是标准答案: 侧边栏可折叠成图标、分栏登录、卡片 + 图表 + 表格的工作台 |
| fastapi/full-stack-fastapi-template 的 frontend | `components/Common/DataTable.tsx`、`Items/*` | 后端同源项目的最小可用形态; 我们要比它多一层"产品感" |
| multica-ai/multica 的 `packages/ui` | shadcn 作为独立设计系统包 | 组件层与业务层彻底分离, 多端复用 |

---

## 一、为什么它们好看, 我之前为什么丑

高星项目的"好看"不是配色天赋, 是一套可以照抄的纪律。逐条对照我之前犯的错:

| 它们做对的 | 我之前的错 |
|---|---|
| **一套 token 管全部颜色**: `--background / --foreground / --muted / --border / --primary ...`, oklch 色空间, 深浅主题各一份, 组件只引用 token | 纯黑 `#0a0a0a` 背景 + 一个 emerald 强调色硬编码, 没有 muted / border 层级, 只有暗色 |
| **一个应用壳**: 可折叠侧边栏 + 粘性头部(触发器、面包屑、搜索、主题、头像)+ 内容区(标题、描述、主按钮) | 一条顶栏 + 居中 max-w 容器, 像文档页不像后台 |
| **表格是产品**: 工具栏(搜索 + 多面筛选 + 列显隐)、可排序列头、行多选 + 批量操作、行操作菜单、分页器可选页大小、hover 行高亮、粘性首列 | 裸 `<table>` + 上一页下一页 |
| **状态齐全**: 空状态有插画和引导按钮、加载用骨架屏、错误有 401 / 403 / 404 / 500 页、每个动作有 toast、危险操作有二次确认(输入名字确认) | 加载转圈, 空表格一行"暂无数据", 删除用 `window.confirm` |
| **键盘与命令面板**: Ctrl+K 命令面板跳页 / 切主题 / 退出, 输入框显示 Kbd 提示 | 无 |
| **信息密度对**: 表格 `text-sm`, 单元格 `py-2`, 卡片 `gap-4`, 页面 `p-4 md:p-6`; 该密的密, 该留白的留白 | 全站一种字号, 间距靠感觉 |
| **单一图标库 + 单一字体**: lucide 全站, Inter(或系统栈) | 图标混用, 字体默认 |
| **微动效克制**: tw-animate-css 的 fade / zoom 只用在 dialog、popover、sheet 进出场; 页面切换有顶部进度条 | 无动效或乱动 |
| **登录页有品牌面**: 分栏, 左品牌 / 引言 / 渐变, 右表单卡; 密码可显隐 | 页中央一张卡 |
| **导航按权限配置化**: 一份 `sidebar-data.ts` 描述分组 / 图标 / 路由 / 所需权限码, 壳按当前用户过滤 | 写死在 JSX 里 |

一句话: **不要自己发明视觉, 用 shadcn 官方组件与 blocks, 用高星模板的壳与表格, 把精力放在业务字段与流程上。**

---

## 二、硬规范(写页面前逐条对照)

### 2.1 主题与 token

- 颜色只能用 token 类: `bg-background text-foreground bg-card bg-muted text-muted-foreground border-border bg-primary text-primary-foreground text-destructive`。**禁止**在业务代码里写 `bg-[#...]`、`text-neutral-500` 这类原始色。
- `--radius: 0.625rem`; 卡片 `rounded-xl`, 输入 / 按钮 `rounded-md`, 徽标 `rounded-full` 或 `rounded-md`。
- 深 / 浅 / 跟随系统三态, next-themes class 策略。品牌原色集中在 `web/src/styles/theme.css`, 深浅模式共用。链接与细边框用 `primary-emphasis`, 湖蓝和鲜绿只用于品牌元素, 不替换组件的 `secondary` 与 `accent`。
- 字体 Inter(index.html 引 Google Fonts, 失败回退系统栈); 数字用 `tabular-nums`。
- 图标只用 lucide-react, 尺寸 16(行内)/ 20(按钮)/ 24(空状态)。

### 2.2 应用壳(所有已登录页面共用)

```
SidebarProvider
  AppSidebar(collapsible="icon")
    SidebarHeader: 品牌 / 工作区
    SidebarContent: NavGroup x N(标题 + 若干 NavItem, 支持子菜单折叠)
    SidebarFooter: NavUser(头像 + 名字 + 下拉: 个人资料 / 修改密码 / 主题 / 退出)
  SidebarInset
    Header(sticky, h-16): SidebarTrigger | Breadcrumb | 右侧: Search(触发 cmdk, 显示 Kbd) ThemeSwitch ProfileDropdown
    Main(p-4 md:p-6): PageHeader(title, description, primaryButtons) + 内容
```

- 导航来自一份配置 `sidebar-data.ts`: `{ title, url, icon, permission? , items? }`, 壳用 `hasPermission` 过滤; 新 feature 加一条配置, 不改壳。
- 命令面板(cmdk)必须有: 导航到每个页面、切换主题、退出登录; 快捷键 Ctrl/Cmd+K。
- 路由切换顶部进度条(NavigationProgress)。

### 2.3 页面骨架

- 每页顶部: `h2 text-2xl font-bold tracking-tight` 标题 + `text-muted-foreground` 一句描述 + 右侧主按钮(最多 2 个, 主按钮实心, 次按钮 outline)。
- 内容区宽度用容器查询 `@container/content`, 不写死 `max-w-6xl`。
- 列表页 = PageHeader + DataTable; 详情 / 编辑优先 Dialog(字段 <= 8)或 Sheet(字段多、有分组), 不新开整页。
- 工作台首页 = 统计卡片行(4 张, 每张: 标题 + 大数字 + 副说明 + 图标)+ 图表卡(shadcn Chart + recharts)+ 列表卡。

### 2.4 数据表(通用组件 `components/data-table/`)

- 组成: `DataTableToolbar`(搜索输入 + `FacetedFilter` x N + 重置 + `ViewOptions`)、`DataTableColumnHeader`(可排序、可隐藏)、行多选列、`DataTableRowActions`(下拉: 编辑 / 其它动作 / 危险动作分组并标红)、`DataTablePagination`(已选 x / 共 y, 每页条数选择, 首末上下页)、`DataTableBulkActions`(选中后底部浮出)。
- 单元格: 状态用 `Badge variant="outline"` + 语义色类; 人用头像首字母 + 名字; 长文本用 `LongText`(截断 + tooltip); 时间用相对时间 + tooltip 绝对时间。
- 空结果一行居中 `h-24 text-center`; 加载时表体骨架 5 行。
- 表格一律 manual 模式(`manualPagination / manualSorting / manualFiltering`), 状态映射成后端 `XxxListQuery` 参数(`limit / offset / q / sort / order / 过滤字段`), 用 `hooks/use-table-url-state.ts` 同步到 URL(分页 / 筛选可刷新、可分享); **禁止拉全量再本地筛**。搜索输入防抖 300ms, 改筛选时页码归零。

### 2.5 表单

- react-hook-form + zod + shadcn `Form / FormField / FormItem / FormLabel / FormControl / FormMessage`; 错误就地显示, 提交按钮 loading 态禁用。
- 密码框用 `PasswordInput`(显隐切换); 多选用 checkbox 组或 `Select`; 布尔用 `Switch`。
- Dialog 表单: 标题 + 一句说明 + 字段 + 底部 `取消 / 保存`; 保存成功关窗 + toast + 失效查询。

### 2.6 反馈与状态

- 成功 / 失败一律 sonner toast, 文案中文、带对象名("已停用用户 bob")。
- 危险操作走 `ConfirmDialog`: 标题红字, 说明后果, 破坏性动作要求输入名称确认。
- 空状态: 图标 + 一句话 + 主按钮(如"新建用户")。
- 错误页: 401 / 403 / 404 / 500 各一页, 有返回首页按钮。
- 权限: 无权限的按钮**不渲染**而不是禁用; 无权限的路由 403 页。

### 2.7 响应式

- 侧边栏 < md 变抽屉(shadcn Sidebar 自带); 表格 < md 首列粘性、工具栏换行; 卡片网格 `grid-cols-1 md:grid-cols-2 xl:grid-cols-4`。

---

## 三、什么叫"AI 友好 / AI 原生"的前端

这里的 AI 友好指两件事: **AI 写得对**, 和**用户用得像 AI 产品**。

**AI 写得对**(代码层):
- 组件是 copy-in 的源码(shadcn), 不是黑盒 npm 组件; LLM 能读、能改、能补。
- 约定固定且可枚举: feature 目录五件套(`api.ts / hooks.ts / components/ / pages/ / schemas.ts`), 表格永远用 `components/data-table`, 表单永远 RHF + zod, 数据永远 React Query。约定越死, 生成越稳。
- 契约来自 openapi 生成, 类型不手写, AI 改后端后前端编译期报错而不是运行期。
- 页面 = 配置 + 组合: 导航是数据, 列定义是数据, 筛选项是数据; AI 加页面就是加几条配置。
- 每个 feature 有一个可照抄的样板(iam), 提示词里写"照 iam 的模式"即可。

**用得像 AI 产品**(交互层):
- 键盘优先: 命令面板、Kbd 提示、表格快捷键(Esc 关、Enter 确认)。
- 信息密度高但有层级: 密表格 + 宽留白的卡片, Linear / Vercel / Raycast 那种。
- 即时反馈: 乐观更新或至少 loading 态 + toast, 不让用户等白屏。
- 深色优先设计, 浅色同等打磨。
- 需要对话 / 助手界面时用 assistant-ui 或 vercel/ai-chatbot 的组件, 不自己画气泡。

---

## 四、库选型清单

| 用途 | 采用 | 理由 / 备注 |
|---|---|---|
| 组件 | shadcn/ui(new-york, Radix)+ 官方 blocks | 事实标准, copy-in, AI 最熟 |
| 样式 | Tailwind v4 + tw-animate-css | 与 shadcn 同源 |
| 图标 | lucide-react | 单一来源 |
| 表格 | @tanstack/react-table + `components/data-table`(照 shadcn-admin) | 官方 data-table 模式 |
| 表单 | react-hook-form + zod + shadcn Form | 官方模式; TanStack Form 是备选, 不混用 |
| 数据 | @tanstack/react-query | 唯一的服务端状态层 |
| 命令面板 | cmdk(shadcn Command) | kbar 是备选 |
| 图表 | recharts + shadcn Chart | 官方封装, token 联动; 复杂可视化再看 ECharts |
| 主题 | next-themes | class 策略 |
| 通知 | sonner | |
| 路由 | react-router-dom 7 | 够用; TanStack Router 要时再换 |
| URL 状态 | nuqs(Next 专用, 我们不用); react-router 的 searchParams 自封装 | |
| 拖拽 | dnd-kit | 看板类页面 |
| 对话 / 助手 UI | assistant-ui 或 vercel/ai-chatbot 组件 | 需要时引入 |
| 营销页动效 | magicui / aceternity | **只用于落地页**, 后台禁用 |
| 不采用 | Ant Design / MUI / Element | 与 shadcn 混用会打架, 视觉不统一 |

---

## 五、交付前自检清单

- [ ] 页面在应用壳里, 有标题 + 描述 + 主按钮; 导航已加进 `sidebar-data.ts` 并带权限码
- [ ] 没有任何原始色值 / `text-neutral-*`; 深浅主题各截一张图看过
- [ ] 列表用了 `components/data-table` 全套(工具栏、排序、多选、分页、行操作)
- [ ] 表单 RHF + zod, 错误就地, 提交 loading
- [ ] 空状态 / 骨架屏 / 错误页 / toast / 确认框 齐全
- [ ] 无权限按钮不渲染, 路由 403
- [ ] 命令面板能跳到本页
- [ ] 手机宽度看过一遍
- [ ] `pnpm check:web` 全绿, 契约测试覆盖本页主流程

---

## 六、反模式(见到就改)

- 纯黑背景 + 单一强调色 + 无边框层级
- 居中大卡片式登录页
- 自己手写 shadcn 已有的组件
- 裸表格、没有工具栏、上一页下一页两个按钮
- `window.confirm` / `alert`
- 英文占位文案与中文界面混排
- 把 API 类型手写在前端
- 在组件里直接 fetch
- 一个按钮既做主操作又做危险操作
