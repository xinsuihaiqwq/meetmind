# Meeting Minutes Agent — 开发日志

> 项目启动：2026-07-06 | 产品名：MeetMind

---

## 快速启动

### 后端（FastAPI）

```bash
cd meeting-minutes-agent/backend

# 首次运行：安装依赖
pip install -r requirements.txt

# 启动服务
uvicorn app.main:app --reload --port 8000

# 访问 API 文档: http://127.0.0.1:8000/docs
```

### 前端（Next.js）

```bash
cd meeting-minutes-agent/frontend

# 首次运行：安装依赖
npm install

# 确保 .env.local 指向后端
# NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1

# 启动开发服务器
npm run dev

# 打开浏览器: http://localhost:3000
```

### API 状态

| 服务 | 状态 | 配置 |
|------|------|------|
| DeepSeek LLM | ✅ 可用 | `LLM_PROVIDER=deepseek` `LLM_MODEL=deepseek-v4-pro` |
| Paraformer 语音 | ✅ 可用 | `DASHSCOPE_API_KEY=sk-ws-...` |
| SMTP 邮件 | ✅ 可用 | QQ 邮箱授权码 |

### Mock 模式（无需 API Key）

```bash
# .env 中设置:
LLM_MOCK=true
SPEECH_MOCK=true
```

---

## 2026-07-06 | Step 1: 项目初始化 ✅

- [x] 系统架构设计完成（docs/architecture.md v1.0，7 章完整设计）
- [x] 设计文档覆盖：系统架构、数据库 ER、API 一览、Prompt 工程、前端组件树、后端服务层、部署方案
- [x] Backend 骨架：FastAPI + config.py + main.py + health check + 包结构
- [x] Frontend 骨架：Next.js 14 + TypeScript + TailwindCSS + globals.css（原型 Design Tokens 100% 复用）
- [x] API 客户端封装（lib/api.ts）+ 工具函数（lib/utils.ts）
- [x] Auth Context 路由守卫（_app.tsx）
- [x] 前后端均通过编译/启动验证

---

## 2026-07-06 | Step 2: 数据库模型 ✅

- [x] database.py — SQLAlchemy 2.0 异步引擎 + async_session + get_db 依赖注入
- [x] User model — id/email(username)/hashed_password/avatar_initial + UserSettings 1:1
- [x] UserSettings model — summary_level/auto_action_items/speaker_id/email_* 开关
- [x] Meeting model — title/date/host/participants(JSON)/raw_text/summary(JSON)/source_type/status
- [x] ActionItem model — owner/task/deadline/priority/status + meeting_id FK (CASCADE)
- [x] Issue model — content/category/status + meeting_id FK (CASCADE)
- [x] 全部 5 表通过创建、插入、关联查询验证

## 2026-07-06 | Step 3: FastAPI 骨架 ✅

- [x] Pydantic schemas — auth/meeting/action_item/issue/settings 全部请求+响应模型
- [x] API 路由 — 9 个路由文件，17 个路径，按设计文档完整注册
- [x] 路由列表: /auth/* × 3, /upload, /transcribe, /summarize, /meetings × 4, /action-items × 2, /issues × 2, /export × 3, /settings × 2
- [x] dependencies.py — JWT 占位依赖注入（Step 4 实现）
- [x] main.py — 9 router include + 启动时自动建表
- [x] OpenAPI /docs 生成正确，全部 endpoint 可访问

---

## 2026-07-06 | Step 4: 认证模块 ✅

- [x] auth_service.py — bcrypt 密码哈希 + JWT 签发/验证 + 注册/登录/查用户
- [x] dependencies.py — get_current_user 从 Bearer Token 解析用户，401 拦截
- [x] POST /auth/register — 创建 User + UserSettings + 返回 JWT
- [x] POST /auth/login — 邮箱+密码验证 → JWT
- [x] GET /auth/me — 当前用户信息
- [x] GET/PUT /settings — 用户设置读写，部分更新
- [x] 全部 7 个 API 文件激活 current_user 依赖注入
- [x] 端到端测试: Register → Login → Me → Settings GET → Settings PUT 全通过

---

## 2026-07-06 | Step 5: 文件上传 ✅

- [x] file_utils.py — 类型检测/扩展名白名单/文件大小校验/txt+docx+聊天记录文本提取
- [x] text_utils.py — 文本清洗/时长估算/时间戳提取
- [x] upload_service.py — 文件→磁盘→类型检测→文本提取→Meeting CRUD
- [x] POST /upload — multipart 文件+表单参数→Meeting 响应
- [x] GET/PATCH/DELETE /meetings/{id} — CRUD 全部实现，含用户归属校验
- [x] 端到端测试: Upload txt → List(分页) → Detail(含空 items/issues) 全通过

---

## 2026-07-06 | Step 6: 语音转写 ✅

- [x] speech_service.py — Paraformer 真实 API + Mock 模式双路径
- [x] 真实模式: dashscope.audio.asr.Transcription.async_call → 轮询 → 提取全文
- [x] Mock 模式: SPEECH_MOCK=true → 生成模拟中文转写文本（含发言人+时间戳）
- [x] POST /transcribe/{id} — 校验归属+audio类型+状态，转写后 raw_text 写入
- [x] 端到端测试: Upload .wav → status=uploaded → transcribe → status=transcribed (886 chars Mock)

---

## 2026-07-06 | Step 7: LLM + Prompt 模板 ✅

- [x] summary_prompt.py — 纪要生成 Prompt，支持 detailed/standard/concise 三档
- [x] action_item_prompt.py — 行动项提取 Prompt，三要素校验 + 优先级推断
- [x] issue_prompt.py — 遗留问题提取 Prompt，4 类分类 + 触发词识别
- [x] llm_service.py — OpenAI SDK 封装，支持 openai/deepseek/qwen 切换
- [x] JSON 解析: ```json 代码块提取 → json.loads → retry × 1
- [x] Mock 模式: LLM_MOCK=true → 3 种 Prompt 返回模拟数据结构
- [x] prompts/ 目录 — 3 个 Markdown 版 Prompt 参考文档
- [x] 测试: Mock 模式 3 次 LLM 调用全部返回正确 JSON

---

## 2026-07-06 | Step 8: 纪要生成 ✅

- [x] summary_service.py — 并行 3 次 LLM + 解析写入 Meeting/ActionItem/Issue
- [x] POST /summarize/{id} — 触发 AI 分析，校验 raw_text 非空 + 用户归属
- [x] GET /meetings/{id}/action-items — 行动项列表（校验归属）
- [x] PATCH /action-items/{id} — 更新状态/负责人/截止（校验归属）
- [x] GET /meetings/{id}/issues — 遗留问题列表（校验归属）
- [x] PATCH /issues/{id} — 更新状态（校验归属）
- [x] 端到端测试: Summarize → 5 action items + 3 issues → Toggle done 全通过

---

## 2026-07-06 | Step 9: 导出 + 邮件 ✅

- [x] export_service.py — Markdown/DOCX/PDF 三种格式导出
- [x] MD: 优先查 meeting.summary.markdown，兜底 raw_text
- [x] DOCX: python-docx 生成，含基本信息/讨论/决策/风险/行动项表格/遗留问题
- [x] PDF: reportlab 生成，含表格样式
- [x] email_service.py — SMTP 异步发送，未配置 SMTP 时跳过（不阻断主流程）
- [x] GET /export/{md|docx|pdf}/{id} — 下载端点，校验归属 + Content-Disposition
- [x] Mock LLM 路由修复: 角色关键词匹配替代文本关键词匹配

已知问题:
- PDF 中文需注册字体（当前 reportlab 使用 Helvetica，生产需替换思源黑体）
- Content-Disposition 中文文件名使用 URL 编码

---

## 2026-07-06 | Step 10: 前端全页面 ✅

- [x] Sidebar.tsx — MeetMind logo + 4 导航项 + 用户信息/退出
- [x] Topbar.tsx — 菜单按钮 + 搜索栏 + 通知铃铛
- [x] DashboardLayout.tsx — 三栏布局（可折叠 Sidebar）
- [x] pages/index.tsx — 仪表盘：统计卡片 + 近期会议列表 + 快捷操作
- [x] pages/library.tsx — 会议库：FilterBar 筛选 + MeetingGrid 卡片
- [x] pages/new.tsx — 新建会议：UploadZone 拖拽 + 表单 + 进度条
- [x] pages/meeting/[id].tsx — 会议详情：Header + Tabs(转录/摘要/行动项) + 导出按钮
- [x] pages/settings.tsx — 设置：个人资料/通知偏好/AI 配置，Toggle + Select
- [x] pages/register.tsx — 注册页：用户名/邮箱/密码 + 表单校验
- [x] next build 通过，8 个页面全部编译成功

---

## 2026-07-06 | Step 11: 联调测试 + 文档 ✅

- [x] docs/api.md — 完整 API 文档（17 端点 + 错误码 + Mock 模式说明）
- [x] docs/database.md — 数据库设计文档（6 表 ER + 字段说明 + 状态机）
- [x] docs/deployment.md — 部署说明（开发/Docker/Nginx/中文PDF字体）
- [x] README.md — 项目总览 + 快速开始 + API 一览 + 环境变量
- [x] E2E 联调测试: Register → Upload → Summarize → ActionItems → Issues → MD/DOCX/PDF Export → Settings 全部通过
- [x] Backend 17 endpoints 全部返回正确（Upload 200, Summarize 200, Export 200 × 3）
- [x] Frontend 8 pages + next build 0 errors

---

## 项目交付清单

| 类别 | 内容 | 状态 |
|------|------|------|
| 后端 | FastAPI 17 端点 | ✅ |
| 前端 | Next.js 8 页面 | ✅ |
| AI | 3 层 Prompt + Mock/真实双模式 | ✅ |
| 语音 | Paraformer 集成 + Mock 模式 | ✅ |
| 数据库 | SQLite 5 表 + SQLAlchemy 2.0 async | ✅ |
| 认证 | JWT + bcrypt + 路由守卫 | ✅ |
| 导出 | MD / DOCX / PDF | ✅ |
| 邮件 | SMTP 异步发送 | ✅ |
| 文档 | README + API + DB + 部署 + 架构设计 | ✅ |
| 测试 | E2E 全流程通过 | ✅ |

---

## 开发进度

| Step | 内容 | 状态 |
|------|------|------|
| 1 | 项目初始化 | ✅ 完成 |
| 2 | 数据库模型 | ✅ 完成 |
| 3 | FastAPI 骨架 | ✅ 完成 |
| 4 | 认证模块 | ✅ 完成 |
| 5 | 文件上传 | ✅ 完成 |
| 6 | 语音转写 | ✅ 完成 |
| 7 | LLM + Prompt | ✅ 完成 |
| 8 | 纪要生成 | ✅ 完成 |
| 9 | 导出 + 邮件 | ✅ 完成 |
| 10 | 前端全页面 | ✅ 完成 |
| 11 | 联调测试 | ✅ 完成 |

---

## 状态说明

| 符号 | 含义 |
|------|------|
| ⬜ | 待开始 |
| 🔄 | 进行中 |
| ✅ | 已完成 |
| ❌ | 已取消 |
