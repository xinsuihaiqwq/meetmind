# MeetMind — 系统架构设计文档

> 版本: v1.0 | 日期: 2026-07-06 | 作者: AI Agent

---

## 一、系统总览

### 1.1 产品定义

- **产品名**：MeetMind
- **项目名**：Meeting Minutes Agent
- **定位**：AI 驱动的会议纪要自动生成助手
- **目标用户**：需要整理会议纪要的个人和团队

### 1.2 核心功能

- 上传会议录音（wav/mp3/m4a/flac）→ 自动转写 → AI 生成纪要
- 上传文本/Word/聊天记录 → 直接 AI 分析
- 自动提取：会议主题、参与人、讨论内容、决策、行动项、遗留问题
- 导出 Markdown / Word / PDF
- 用户注册登录、JWT 认证、邮件通知
- AI 配置可调（摘要详细程度、自动识别开关）

### 1.3 系统架构图

```
┌──────────────────────────────────────────────────────────────────┐
│                         MeetMind                                 │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────────────┐     HTTP/REST     ┌──────────────────┐  │
│  │  Frontend           │◄────────────────►│  Backend         │  │
│  │  Next.js 14 + React │   JWT Bearer     │  FastAPI 0.111   │  │
│  │  TypeScript         │                  │  Python 3.11+    │  │
│  │  TailwindCSS 3.4    │                  │  SQLAlchemy 2.0  │  │
│  │  shadcn/ui          │                  │                  │  │
│  │                     │                  │  服务模块：      │  │
│  │  页面：             │                  │  · AuthService   │  │
│  │  · Dashboard        │                  │  · UploadService │  │
│  │  · 新建会议（上传）  │                  │  · SpeechService │  │
│  │  · 会议详情         │                  │  · LLMService    │  │
│  │  · 会议库           │                  │  · SummaryService│  │
│  │  · 设置             │                  │  · ExportService │  │
│  │  · 登录/注册        │                  │  · EmailService  │  │
│  └─────────────────────┘                  └────────┬─────────┘  │
│                                                    │             │
│                    ┌───────────────────────────────┼───────┐     │
│                    │                               │       │     │
│               ┌────▼─────┐  ┌──────────────┐  ┌───▼──────┐     │
│               │  SQLite  │  │  External APIs│  │  File   │     │
│               │ (开发期)  │  │              │  │  System │     │
│               │          │  │ · Paraformer │  │  /uploads│    │
│               │          │  │ · OpenAI/    │  │  /exports│    │
│               │          │  │   DeepSeek   │  └──────────┘     │
│               └──────────┘  └──────────────┘                   │
└──────────────────────────────────────────────────────────────────┘
```

### 1.4 核心数据流

```
用户上传
  │
  ├── 录音文件 (wav/mp3/m4a/flac) ──▶ Paraformer API ──▶ raw_text
  ├── 文本文件 (txt) ────────────────────────────────▶ raw_text
  ├── Word (docx) ──▶ python-docx 提取 ──────────────▶ raw_text
  └── 聊天记录 (WeChat/Feishu/腾讯会议) ──▶ 格式化 ──▶ raw_text
                          │
                   ┌──────▼──────┐
                   │   Meeting   │
                   │  (DB Row)   │
                   └──────┬──────┘
                          │
                   ┌──────▼──────┐
                   │  并行 LLM   │
                   │  分析 × 3   │
                   └──┬───┬───┬──┘
                      │   │   │
              ┌───────┘   │   └───────┐
              ▼           ▼           ▼
         summary.md  ActionItems  Issues
              │           │           │
              └───────────┴───────────┘
                          │
              ┌───────────▼───────────┐
              │     导出模块          │
              │  · Markdown           │
              │  · Word (docx)        │
              │  · PDF (reportlab)    │
              └───────────────────────┘
```

---

## 二、项目目录结构

```
meeting-minutes-agent/
├── README.md
├── DEVLOG.md
├── docker-compose.yml
│
├── frontend/                       # Next.js 前端
│   ├── package.json
│   ├── next.config.js
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   ├── components.json             # shadcn/ui config
│   ├── .env.local.example
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Topbar.tsx
│   │   │   └── DashboardLayout.tsx
│   │   ├── dashboard/
│   │   │   ├── StatGrid.tsx
│   │   │   ├── RecentMeetings.tsx
│   │   │   └── UpcomingEvents.tsx
│   │   ├── meeting/
│   │   │   ├── MeetingHeader.tsx
│   │   │   ├── TranscriptPanel.tsx
│   │   │   ├── SummaryPanel.tsx
│   │   │   ├── ActionItemList.tsx
│   │   │   ├── ActionItemRow.tsx
│   │   │   └── ExportButton.tsx
│   │   ├── upload/
│   │   │   ├── UploadZone.tsx
│   │   │   ├── MeetingForm.tsx
│   │   │   └── ProgressIndicator.tsx
│   │   ├── library/
│   │   │   ├── FilterBar.tsx
│   │   │   └── MeetingGrid.tsx
│   │   ├── settings/
│   │   │   ├── ProfileSection.tsx
│   │   │   ├── NotificationSection.tsx
│   │   │   └── AIConfigSection.tsx
│   │   └── ui/                    # shadcn/ui 组件
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── useMeetings.ts
│   │   └── useExport.ts
│   ├── lib/
│   │   ├── api.ts
│   │   └── utils.ts
│   ├── pages/
│   │   ├── _app.tsx
│   │   ├── index.tsx              # Dashboard
│   │   ├── meeting/[id].tsx       # 会议详情
│   │   ├── new.tsx                # 新建会议
│   │   ├── library.tsx            # 会议库
│   │   ├── settings.tsx           # 设置
│   │   ├── login.tsx
│   │   └── register.tsx
│   └── styles/
│       └── globals.css            # 原型 Design Tokens
│
├── backend/
│   ├── requirements.txt
│   ├── .env.example
│   ├── app/
│   │   ├── main.py                # FastAPI 入口 + CORS + 生命周期
│   │   ├── config.py              # pydantic-settings 配置管理
│   │   ├── database.py            # SQLAlchemy async engine + session
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   ├── auth.py            # POST /auth/register, /auth/login, GET /auth/me
│   │   │   ├── upload.py          # POST /upload
│   │   │   ├── transcribe.py      # POST /transcribe/{meeting_id}
│   │   │   ├── summarize.py       # POST /summarize/{meeting_id}
│   │   │   ├── meetings.py        # GET/POST/DELETE meetings
│   │   │   ├── action_items.py    # GET/PATCH action items
│   │   │   ├── issues.py          # GET/PATCH issues
│   │   │   ├── export.py          # GET /export/{md|docx|pdf}/{meeting_id}
│   │   │   ├── settings.py        # GET/PUT user settings
│   │   │   └── dependencies.py    # JWT 依赖注入
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   ├── user.py
│   │   │   ├── meeting.py
│   │   │   ├── action_item.py
│   │   │   ├── issue.py
│   │   │   └── user_settings.py
│   │   ├── schemas/
│   │   │   ├── __init__.py
│   │   │   ├── auth.py
│   │   │   ├── meeting.py
│   │   │   ├── action_item.py
│   │   │   ├── issue.py
│   │   │   ├── export.py
│   │   │   └── settings.py
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── auth_service.py
│   │   │   ├── upload_service.py
│   │   │   ├── speech_service.py
│   │   │   ├── llm_service.py
│   │   │   ├── summary_service.py
│   │   │   ├── export_service.py
│   │   │   └── email_service.py
│   │   ├── prompts/
│   │   │   ├── __init__.py
│   │   │   ├── summary_prompt.py
│   │   │   ├── action_item_prompt.py
│   │   │   └── issue_prompt.py
│   │   └── utils/
│   │       ├── __init__.py
│   │       ├── file_utils.py
│   │       └── text_utils.py
│   └── tests/
│       ├── conftest.py
│       ├── test_auth.py
│       ├── test_upload.py
│       ├── test_summarize.py
│       └── test_export.py
│
├── docs/
│   ├── architecture.md            # 本文档
│   ├── api.md                     # API 文档
│   ├── database.md                # 数据库设计
│   └── deployment.md              # 部署说明
│
├── prompts/                       # Prompt 版本管理
│   ├── summary_v1.md
│   ├── action_item_v1.md
│   └── issue_v1.md
│
├── database/
│   └── init.sql                   # 手写 DDL 参考
│
└── tests/
    └── integration/               # 集成测试
```

---

## 三、技术选型

### 3.1 技术栈

| 层 | 选型 | 版本 | 理由 |
|----|------|------|------|
| 前端框架 | Next.js (Pages Router) | 14.x | SSR/SSG可选，实训项目结构直观 |
| 语言（前端） | TypeScript | 5.x | 类型安全，适合实训展示 |
| CSS | TailwindCSS | 3.4 | 原子化CSS，快速出Dashboard |
| 组件库 | shadcn/ui | latest | 基于Radix，复制即用，无依赖绑定 |
| 后端框架 | FastAPI | 0.111+ | 异步原生，自动OpenAPI，Pydantic校验 |
| 语言（后端） | Python | 3.11+ | |
| ORM | SQLAlchemy | 2.0 (async) | 异步支持，后续MySQL改一行配置 |
| 数据校验 | Pydantic | 2.x | 内置FastAPI |
| 数据库 | SQLite → MySQL | — | SQLite零配置开发，生产迁移无痛 |
| 认证 | python-jose + passlib | — | JWT签发+bcrypt哈希 |
| AI | OpenAI SDK (兼容 DeepSeek/Qwen) | 1.x | 统一接口，环境变量切换 |
| 语音识别 | 阿里云 Paraformer (dashscope SDK) | — | 中文识别准确率高 |
| 导出 | python-docx + reportlab | — | 业界标准 |
| 邮件 | aiosmtplib | 3.x | 异步SMTP |
| 配置管理 | pydantic-settings | 2.x | |

### 3.2 前端设计系统

100% 复用 `meetmind-saas-prototype.html` 的设计：

- **Design Tokens**：`--bg`, `--surface`, `--fg`, `--muted`, `--border`, `--accent` 等 CSS 变量，基于 oklch 色彩空间
- **字体**：SF Pro Display / SF Pro Text / SF Mono
- **圆角**：8px / 12px / 16px
- **间距**：4px / 8px / 16px / 24px / 32px / 48px
- **阴影**：sm (0 1px 2px) / md (0 4px 12px)

### 3.3 关键设计决策

| 决策 | 选择 | 理由 |
|------|------|------|
| Pages Router | 是 | 实训项目，结构直观，社区资料多 |
| 3次LLM调用 vs 1次 | 3次独立 | 职责单一，可并行，容错独立 |
| summary存储JSON | 是 | 前端可按section渲染，导出灵活 |
| 上传vs转写分两步 | 两步API | 文本文件跳过转写，异步任务分离 |
| 录制功能 | 占位UI | 本期不做，提示「即将上线」 |
| 前端状态管理 | hook + props | 页面少，无需Redux |
| 异步队列 | 同步等待 | 首版不引入Celery，Paraformer同步 |

### 3.4 会议状态机

```
                    ┌──────────┐
                    │ uploaded │
                    └────┬─────┘
                         │
              ┌──────────┼──────────┐
              │ audio                │ text/docx/chat
         ┌────▼──────┐              │
         │transcribing│              │
         └────┬──────┘              │
              │ (成功)              │
         ┌────▼──────┐              │
         │transcribed│              │
         └────┬──────┘              │
              │                     │
              └──────────┬──────────┘
                         │
                    ┌────▼──────┐
                    │summarizing│
                    └────┬──────┘
                         │
                    ┌────▼──────┐     ┌───────┐
                    │   done    │     │ error │
                    └───────────┘     └───────┘
```

---

## 四、数据库设计

### 4.1 ER 图

```
┌──────────────────┐       ┌──────────────────┐
│      User        │       │  UserSettings    │
├──────────────────┤       ├──────────────────┤
│ id (PK)          │──1:1──│ user_id (PK,FK)  │
│ email (UQ)       │       │ summary_level    │
│ username          │       │ auto_action_items│
│ hashed_password   │       │ speaker_id       │
│ avatar_initial    │       │ email_summary    │
│ created_at        │       │ email_action_deadline│
└──────┬───────────┘       │ email_weekly_report│
       │                   │ created_at        │
       │ 1                 │ updated_at        │
       │                   └──────────────────┘
       │ *
┌──────▼───────────┐
│     Meeting      │
├──────────────────┤
│ id (PK)          │
│ user_id (FK)     │
│ title            │
│ meeting_date     │
│ start_time       │
│ end_time         │
│ host             │
│ participants(JSON)│
│ raw_text         │
│ summary (JSON)   │
│ source_type      │
│ source_filename  │
│ status           │
│ created_at       │
│ updated_at       │
└──────┬───────────┘
       │ 1
       │ *
┌──────▼───────────┐      ┌──────────────────┐
│   ActionItem     │      │      Issue       │
├──────────────────┤      ├──────────────────┤
│ id (PK)          │      │ id (PK)          │
│ meeting_id (FK)  │      │ meeting_id (FK)  │
│ owner            │      │ content          │
│ task             │      │ category         │
│ deadline         │      │ status           │
│ priority         │      │ created_at       │
│ status           │      └──────────────────┘
│ created_at       │
└──────────────────┘
```

### 4.2 表设计

#### User

| 列 | 类型 | 约束 | 说明 |
|----|------|------|------|
| id | INTEGER | PK, AUTO | |
| email | VARCHAR(255) | UNIQUE, NOT NULL | 登录邮箱 |
| username | VARCHAR(100) | NOT NULL | 显示名称 |
| hashed_password | VARCHAR(255) | NOT NULL | bcrypt hash |
| avatar_initial | VARCHAR(1) | NOT NULL | 头像首字母 |
| created_at | DATETIME | NOT NULL, DEFAULT NOW | |

#### UserSettings

| 列 | 类型 | 约束 | 默认值 | 说明 |
|----|------|------|--------|------|
| user_id | INTEGER | PK, FK→User | — | 1:1 |
| summary_level | VARCHAR(16) | NOT NULL | `detailed` | detailed/standard/concise |
| auto_action_items | BOOLEAN | NOT NULL | TRUE | 自动识别行动项 |
| speaker_id | BOOLEAN | NOT NULL | TRUE | 发言人识别 |
| email_summary | BOOLEAN | NOT NULL | TRUE | 摘要就绪通知 |
| email_action_deadline | BOOLEAN | NOT NULL | TRUE | 行动项到期提醒 |
| email_weekly_report | BOOLEAN | NOT NULL | FALSE | 每周报告 |
| created_at | DATETIME | NOT NULL | — | |
| updated_at | DATETIME | NOT NULL | — | |

#### Meeting

| 列 | 类型 | 约束 | 说明 |
|----|------|------|------|
| id | INTEGER | PK, AUTO | |
| user_id | INTEGER | FK→User, NOT NULL | 所属用户 |
| title | VARCHAR(255) | NOT NULL | 会议标题 |
| meeting_date | DATE | NOT NULL | |
| start_time | TIME | NULL | |
| end_time | TIME | NULL | |
| host | VARCHAR(100) | NULL | 主持人 |
| participants | TEXT(JSON) | NULL | `[{"name":"林知言","email":"...","initial":"林"}]` |
| raw_text | TEXT | NULL | 原始全文 |
| summary | TEXT(JSON) | NULL | 结构化纪要 |
| source_type | VARCHAR(20) | NOT NULL | audio/text/wechat/feishu/tencent_meeting/docx |
| source_filename | VARCHAR(500) | NULL | 原始文件名 |
| status | VARCHAR(20) | NOT NULL, DEFAULT `uploaded` | 状态机 |
| created_at | DATETIME | NOT NULL | |
| updated_at | DATETIME | NOT NULL | |

#### ActionItem

| 列 | 类型 | 约束 | 说明 |
|----|------|------|------|
| id | INTEGER | PK, AUTO | |
| meeting_id | INTEGER | FK→Meeting, NOT NULL, CASCADE | |
| owner | VARCHAR(100) | NULL | 负责人，「未明确」表示无法识别 |
| task | TEXT | NOT NULL | 任务描述 |
| deadline | VARCHAR(100) | NULL | 「未明确」或 YYYY-MM-DD |
| priority | VARCHAR(10) | NOT NULL, DEFAULT `medium` | high/medium/low |
| status | VARCHAR(20) | NOT NULL, DEFAULT `pending` | pending/in_progress/done |
| created_at | DATETIME | NOT NULL | |

#### Issue

| 列 | 类型 | 约束 | 说明 |
|----|------|------|------|
| id | INTEGER | PK, AUTO | |
| meeting_id | INTEGER | FK→Meeting, NOT NULL, CASCADE | |
| content | TEXT | NOT NULL | 问题描述 |
| category | VARCHAR(30) | NOT NULL, DEFAULT `other` | decision_pending/need_discuss/risk/other |
| status | VARCHAR(10) | NOT NULL, DEFAULT `open` | open/resolved |
| created_at | DATETIME | NOT NULL | |

### 4.3 summary JSON 结构

```json
{
  "markdown": "# 完整 Markdown 纪要...",
  "sections": {
    "basic_info": {
      "topic": "会议主题",
      "time": "YYYY-MM-DD HH:MM–HH:MM",
      "host": "主持人",
      "participants": ["姓名1", "姓名2"]
    },
    "discussion": [
      {"topic": "话题名", "content": "要点摘要"}
    ],
    "decisions": ["决策1", "决策2"],
    "risks": ["风险1", "风险2"],
    "pending_confirmations": ["待确认事项1"]
  }
}
```

### 4.4 索引

| 表 | 索引 | 用途 |
|----|------|------|
| User | `email` UNIQUE | 登录查询 |
| Meeting | `user_id + created_at DESC` | 用户会议列表 |
| Meeting | `status` | 状态筛选 |
| ActionItem | `meeting_id` | 关联查询 |
| ActionItem | `status` | 待办筛选 |
| Issue | `meeting_id` | 关联查询 |

---

## 五、API 设计

### 5.1 通用约定

| 项目 | 规范 |
|------|------|
| Base URL | `/api/v1` |
| 认证 | `Authorization: Bearer <JWT>` (除 `/auth/*` 外全需要) |
| 请求体 | `application/json`，上传用 `multipart/form-data` |
| 响应体 | `{ "data": ..., "message": "ok" }` |
| 错误体 | `{ "detail": "错误描述" }` |
| 分页 | `?page=1&page_size=20`，响应含 `total, page, page_size` |
| 文档 | 自动生成 OpenAPI `/docs` |
| JWT 过期 | 24 小时 |

### 5.2 完整 API 一览

```
## 认证
POST   /api/v1/auth/register          # 注册
POST   /api/v1/auth/login             # 登录
GET    /api/v1/auth/me                # 当前用户信息

## 文件与处理
POST   /api/v1/upload                 # 上传文件 + 会议元数据
POST   /api/v1/transcribe/{meeting_id}  # 触发语音转写
POST   /api/v1/summarize/{meeting_id}   # 触发 AI 分析

## 会议
GET    /api/v1/meetings               # 列表（分页+筛选）
GET    /api/v1/meetings/{meeting_id}  # 详情（含items/issues/summary）
PATCH  /api/v1/meetings/{meeting_id}  # 更新元数据
DELETE /api/v1/meetings/{meeting_id}  # 删除及关联数据

## Action Items
GET    /api/v1/meetings/{meeting_id}/action-items  # 列表
PATCH  /api/v1/action-items/{item_id}              # 更新状态/负责人/截止

## Issues
GET    /api/v1/meetings/{meeting_id}/issues  # 列表
PATCH  /api/v1/issues/{issue_id}             # 更新状态

## 导出
GET    /api/v1/export/md/{meeting_id}    # 下载 Markdown
GET    /api/v1/export/docx/{meeting_id}  # 下载 Word
GET    /api/v1/export/pdf/{meeting_id}   # 下载 PDF

## 设置
GET    /api/v1/settings                  # 获取用户设置
PUT    /api/v1/settings                  # 更新设置
```

### 5.3 关键 API 详情

**POST /upload**

```
Request: multipart/form-data
  - file (必填)
  - title (必填)
  - meeting_date (必填)
  - start_time (可选)
  - end_time (可选)
  - host (可选)

Response: { "data": { "meeting_id": 1, "status": "uploaded", "source_type": "audio" } }
```

**POST /auth/login**

```
Request:  { "email": "...", "password": "..." }
Response: { "data": { "access_token": "eyJ...", "token_type": "bearer", "user": {...} } }
```

**GET /export/{fmt}/{id}**

```
Response: Content-Disposition: attachment; filename="{title}_纪要.{ext}"
          + 文件流
```

---

## 六、Prompt 工程设计

### 6.1 三层架构

```
Layer 1: summary_prompt       → raw_text + summary_level → Markdown + 结构化 JSON
Layer 2: action_item_prompt   → raw_text → [{owner, task, deadline, priority}]
Layer 3: issue_prompt         → raw_text → [{content, category}]

3 次调用并行执行。每个 Prompt 独立，单一职责。
```

### 6.2 核心原则

1. **不编造** — 信息未知 → 输出 `"未提及"` 或 `"未明确"`
2. **结构化输出** — LLM 返回 ```json ... ``` 代码块，后端解析
3. **拆分调用** — 3 次独立 LLM 调用，每个 Prompt 职责单一
4. **Few-shot** — 每个 Prompt 附带 1-2 个示例
5. **温度控制** — temperature=0.1 保证稳定输出

### 6.3 详细程度控制

从 UserSettings.summary_level 读取，注入 Prompt 模板：

- `detailed`：完整记录每个讨论要点，保留细节
- `standard`：适度精简，保留关键结论和数据
- `concise`：只提取决策、行动项、风险，省略过程讨论

### 6.4 LLM 供应商配置

```python
LLM_PROVIDER: "openai" | "deepseek" | "qwen"

suppliers = {
    "openai":   "https://api.openai.com/v1",
    "deepseek": "https://api.deepseek.com/v1",
    "qwen":     "https://dashscope.aliyuncs.com/compatible-mode/v1",
}
# 统一使用 OpenAI SDK 兼容接口
```

### 6.5 响应解析

```
LLM 返回 → 正则提取 ```json ... ``` → json.loads → Pydantic 校验 → 入库
解析失败 → 重试 1 次 → 仍失败 → Meeting.status = "error"
```

---

## 七、前端架构

### 7.1 原型复用

100% 复用 `meetmind-saas-prototype.html`：
- 全部 CSS Design Tokens → `globals.css`
- 全部 HTML 结构 → React 组件拆分
- 全部交互逻辑（tab、filter、drag、toggle）→ React 实现

### 7.2 路由映射

| Screen | 路由 | API 支持 |
|--------|------|----------|
| Dashboard | `/` | GET /meetings, GET /auth/me |
| 会议详情 | `/meeting/[id]` | GET /meetings/{id} |
| 新建会议 | `/new` | POST /upload → /transcribe → /summarize |
| 会议库 | `/library` | GET /meetings (分页+筛选) |
| 设置 | `/settings` | GET/PUT /settings |
| 登录 | `/login` | POST /auth/login |
| 注册 | `/register` | POST /auth/register |

### 7.3 组件树

```
_app.tsx
├── AuthProvider (JWT 状态管理)
│   └── DashboardLayout
│       ├── Sidebar (Brand + Nav + UserFooter)
│       ├── Topbar (MenuBtn + Search + Notifications)
│       └── Content (页面切换)
│
│   Pages:
│   ├── index.tsx → StatGrid, RecentMeetings, UpcomingEvents, QuickActions
│   ├── meeting/[id].tsx → MeetingHeader, Tabs[Transcript|Summary|Actions], ExportButton
│   ├── new.tsx → UploadZone, MeetingForm, ProgressIndicator
│   ├── library.tsx → FilterBar, MeetingGrid
│   ├── settings.tsx → SettingsNav, ProfileSection, NotificationSection, AIConfigSection
│   ├── login.tsx
│   └── register.tsx
```

### 7.4 状态管理

```
Auth State       → useAuth() hook — JWT + user，localStorage 持久化
Meeting List     → useMeetings() hook — fetch 拉取
Current Meeting  → useState in [id].tsx
Settings         → useState in settings.tsx
Upload Progress  → useState in new.tsx
```

无 Redux/Zustand。页面少，hook + props 够用。

### 7.5 认证路由守卫

- 无 token → 跳转 `/login`
- 已登录访问 `/login` → 跳转 `/`
- `_app.tsx` 中 AuthProvider 统一处理

---

## 八、后端服务设计

### 8.1 服务层架构

```
api/  (路由层 — 薄层，参数提取 + 调用 service + 返回)
  │
  ▼
services/  (业务逻辑层)
  ├── auth_service.py      — 注册/登录/JWT/密码
  ├── upload_service.py    — 文件保存/类型检测/文本提取
  ├── speech_service.py    — Paraformer 调用
  ├── llm_service.py       — LLM SDK 封装 + JSON 解析
  ├── summary_service.py   — 纪要生成编排（3 次 LLM 并行）
  ├── export_service.py    — MD/DOCX/PDF 生成
  └── email_service.py     — SMTP 邮件发送
  │
  ▼
models/  (ORM 模型)
database.py  (Session 工厂)
```

### 8.2 各服务职责

| 服务 | 核心函数 | 依赖 |
|------|---------|------|
| auth_service | register(), login(), get_current_user() | passlib, python-jose |
| upload_service | save_file(), extract_text_*() | python-docx, file_utils |
| speech_service | transcribe() | dashscope SDK |
| llm_service | call_llm(), call_llm_with_json() | openai SDK |
| summary_service | generate_summary() | llm_service × 3 |
| export_service | export_md/docx/pdf() | python-docx, reportlab |
| email_service | send_summary_ready(), send_deadline_reminder() | aiosmtplib |

### 8.3 异常体系

```python
class MeetMindError(Exception):           # 基类
class AuthError(MeetMindError): ...       # 401
class UploadError(MeetMindError): ...     # 400
class SpeechError(MeetMindError): ...     # 502
class LLMError(MeetMindError): ...        # 502
class ExportError(MeetMindError): ...     # 500
```

### 8.4 日志策略

```python
# 每模块
logger = logging.getLogger(__name__)
# 格式: "%(asctime)s | %(levelname)-8s | %(name)s:%(funcName)s:%(lineno)d | %(message)s"
# 记录点: API 入口/出口（INFO）、外部调用耗时（INFO）、异常（ERROR + traceback）
```

---

## 九、部署方案

### 9.1 开发环境

```bash
# 后端
cd backend && python -m venv venv && pip install -r requirements.txt
cp .env.example .env  # 填入 API Keys
uvicorn app.main:app --reload --port 8000

# 前端
cd frontend && npm install
cp .env.local.example .env.local
npm run dev  # http://localhost:3000
```

### 9.2 Docker Compose

```yaml
services:
  backend:
    build: ./backend
    ports: ["8000:8000"]
    volumes: [./uploads:/app/uploads, ./data:/app/data]
    env_file: ./backend/.env

  frontend:
    build: ./frontend
    ports: ["3000:3000"]
    depends_on: [backend]
```

### 9.3 环境变量

```bash
# 核心
SECRET_KEY=                    # JWT 签名密钥
DATABASE_URL=sqlite+aiosqlite:///./meetmind.db

# LLM
LLM_PROVIDER=deepseek
LLM_API_KEY=sk-***
LLM_MODEL=gpt-4o-mini

# 语音
DASHSCOPE_API_KEY=sk-***

# 邮件
SMTP_HOST=smtp.qq.com
SMTP_PORT=587
SMTP_USER=***
SMTP_PASSWORD=***
SMTP_FROM=***

# Mock 模式（无 API Key 时）
SPEECH_MOCK=true
LLM_MOCK=true
```

---

## 十、开发顺序

```
Step 1  ✅ 项目初始化     — 目录/config/requirements/package.json/.env
Step 2  ⬜ 数据库模型     — 5 ORM + database.py + 建表
Step 3  ⬜ FastAPI 骨架   — main.py + CORS + health + 路由注册
Step 4  ⬜ 认证模块       — User + JWT + /auth/*
Step 5  ⬜ 文件上传       — UploadZone → upload_service → /upload
Step 6  ⬜ 语音转写       — speech_service → /transcribe
Step 7  ⬜ LLM + Prompt   — llm_service + 3 Prompt 模板
Step 8  ⬜ 纪要生成       — summary_service → /summarize
Step 9  ⬜ 导出 + 邮件    — export_service + email_service
Step 10 ⬜ 前端全页面     — 6 pages + components + API 对接
Step 11 ⬜ 联调测试       — e2e + docs + README
```

---

## 十一、风险与缓解

| 风险 | 概率 | 缓解 |
|------|------|------|
| Paraformer API 限流 | 中 | Mock 模式 `SPEECH_MOCK=true` |
| LLM 不遵守 JSON 格式 | 中 | 重试 + 正则兜底 |
| 中文字体 PDF 乱码 | 高 | 预置思源黑体 |
| 前端原型还原度 | 中 | CSS 直接复用，Tailwind 扩展 |

---

> 本文档覆盖: 系统架构 / 数据库设计 / API设计 / Prompt工程 / 前端架构 / 后端服务 / 部署 / 开发顺序

> 详细 Prompt 正文见 `prompts/` 目录，API 详细请求响应见 `docs/api.md`
