# TaskHub — 团队任务与文件管理平台

基于 Next.js 14+ 的现代化任务管理与文件协作系统，支持看板视图、日历拖拽、AI 辅助、文件在线预览等功能。

## 功能特性

### 任务管理
- **多视图切换** — 列表视图、看板视图、日历视图
- **任务 CRUD** — 创建、编辑、删除、归档任务
- **子任务** — 支持多级子任务管理
- **任务关联** — 建立任务之间的依赖与关联关系
- **优先级与状态** — 低/中/高/紧急 四级优先级，多状态流转
- **标签与分类** — 自定义标签和任务分类
- **模板** — 任务模板快速创建，支持自动创建文件夹
- **Excel 导入导出** — 批量导入任务、导出任务列表

### 文件管理
- **文件上传** — 拖拽上传、进度条显示
- **文件预览** — 图片、PDF、视频、音频、文本文件在线预览
- **文件操作** — 移动、复制、重命名、删除
- **文件夹管理** — 创建、重命名、删除文件夹，树形结构浏览
- **压缩/解压** — 在线创建 ZIP、解压 ZIP 文件、预览压缩包内容
- **文件统计** — 存储用量统计、文件类型分布
- **跨文件夹搜索** — 全局文件搜索

### AI 功能
- **任务分解** — AI 将任务拆分为多个子任务
- **优先级建议** — 根据任务描述智能建议优先级
- **任务摘要** — 自动生成任务摘要
- **文件整理** — AI 建议文件组织结构
- **文件重命名建议** — 智能规范化文件名
- **文件分类** — 按类型和用途自动分类文件
- **重复文件检测** — 识别重复或相似文件

### 其他功能
- **深色模式** — 全局深色/浅色主题切换，自动跟随系统偏好
- **通知提醒** — 过期任务提醒、今日到期提醒、浏览器通知
- **数据统计** — 任务完成率、优先级分布、趋势图表（Recharts）
- **日历视图** — 在日历上查看和拖拽调整任务日期
- **响应式布局** — 侧边栏导航，适配不同屏幕尺寸

## 技术栈

| 类别 | 技术 |
|------|------|
| 框架 | Next.js 16 (App Router) |
| 语言 | TypeScript 5 |
| 样式 | Tailwind CSS 4 |
| 数据库 | SQLite (Prisma ORM) |
| AI 集成 | OpenAI SDK (兼容 Grok、GPT 等) |
| 图表 | Recharts |
| 文件处理 | JSZip, xlsx |
| 图标 | Lucide React |

## 快速开始

### 环境要求
- Node.js 18+
- npm / pnpm / yarn

### 安装依赖
```bash
cd task-hub
npm install
```

### 初始化数据库
```bash
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
```

### 启动开发服务器
```bash
npm run dev
```
打开 [http://localhost:3000](http://localhost:3000) 查看效果。

### 生产构建
```bash
npm run build
npm start
```

## 环境变量

在 `task-hub/` 目录下创建 `.env.local` 文件：

```bash
# AI 功能配置（可选，不配置则 AI 功能不可用）
AI_BASE_URL=http://localhost:8080/v1
AI_API_KEY=your-api-key-here
AI_MODEL=grok-3

# 数据库 URL（默认已配置，通常无需修改）
DATABASE_URL="file:./dev.db"
```

> **注意**：`.env.local` 已被 `.gitignore` 忽略，不会提交到版本库。

## 项目结构

```
task-hub/
├── app/                  # Next.js App Router 页面
│   ├── api/              # API Routes
│   │   ├── tasks/        # 任务 CRUD API
│   │   ├── files/        # 文件管理 API
│   │   ├── ai/           # AI 功能 API
│   │   ├── notifications/# 通知 API
│   │   ├── templates/    # 任务模板 API
│   │   └── config/       # 配置 API
│   ├── tasks/            # 任务列表、看板、详情页
│   ├── files/            # 文件浏览页
│   ├── calendar/         # 日历视图页
│   ├── stats/            # 数据统计页
│   └── settings/         # 设置页
├── components/           # React 组件
├── lib/                  # 工具函数和配置
├── prisma/               # Prisma Schema 和种子数据
└── public/               # 静态资源
```

## 脚本命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动开发服务器（带 webpack） |
| `npm run build` | 生产构建 |
| `npm start` | 启动生产服务器 |
| `npx prisma studio` | 打开数据库管理界面 |
| `npx prisma db push` | 同步 Schema 到数据库 |

## 版本历史

| 版本 | 日期 | 说明 |
|------|------|------|
| v0.1.0 | 2026-05 | 初始版本，核心功能完整实现 |

## License

MIT
