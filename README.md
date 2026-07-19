# MeetMind — AI 会议纪要智能体

> AI 驱动的会议纪要自动生成助手 | 计算机软件综合实训项目

## 功能

- 上传会议录音（wav/mp3/m4a/flac）→ 自动转写 → AI 生成纪要
- 上传文本/Word/聊天记录（企业微信/飞书/腾讯会议）→ 直接 AI 分析
- 自动提取：会议主题、参与人、讨论内容、决策、行动项、遗留问题
- 导出 Markdown / Word / PDF
- 用户注册登录、JWT 认证、邮件通知
- AI 配置可调（摘要详细程度、自动识别开关）

## 技术栈

| 层 | 技术 |
|----|------|
| 前端 | Next.js 14 + React + TypeScript + TailwindCSS + shadcn/ui |
| 后端 | FastAPI (Python 3.11+) + SQLAlchemy 2.0 async |
| AI | OpenAI SDK（兼容 DeepSeek/Qwen） |
| 语音 | 阿里云 Paraformer (DashScope) |
| 数据库 | SQLite（开发）/ MySQL（生产） |
| 导出 | python-docx + reportlab |
| 邮件 | aiosmtplib |

## 快速开始

### 1. 后端

```bash
cd backend
python -m venv venv
source venv/Scripts/activate  # Windows
pip install -r requirements.txt
cp .env.example .env          # 编辑 .env 填入 API Keys

# Mock 模式（无需 API Key）
# .env 中设置: LLM_MOCK=true SPEECH_MOCK=true

uvicorn app.main:app --reload --port 8000
# API 文档: http://localhost:8000/docs
```

### 2. 前端

```bash
cd frontend
npm install
cp .env.local.example .env.local
npm run dev
# 打开: http://localhost:3000
```

### 3. Docker（可选）

```bash
docker-compose up
```

## 项目结构

```
meeting-minutes-agent/
├── frontend/     # Next.js 前端 (8 页面)
├── backend/      # FastAPI 后端 (17 API 端点)
├── docs/         # 设计文档
├── prompts/      # Prompt 模板
├── database/     # DDL 参考
└── tests/        # 测试
```

## API 总览

```
POST   /api/v1/auth/register          # 注册
POST   /api/v1/auth/login             # 登录
GET    /api/v1/auth/me                # 当前用户

POST   /api/v1/upload                 # 上传文件
POST   /api/v1/transcribe/{id}        # 语音转写
POST   /api/v1/summarize/{id}         # AI 分析

GET    /api/v1/meetings               # 会议列表
GET    /api/v1/meetings/{id}         # 会议详情
PATCH  /api/v1/meetings/{id}         # 更新会议
DELETE /api/v1/meetings/{id}         # 删除会议

GET    /api/v1/meetings/{id}/action-items  # 行动项
PATCH  /api/v1/action-items/{id}           # 更新行动项

GET    /api/v1/meetings/{id}/issues  # 遗留问题
PATCH  /api/v1/issues/{id}           # 更新问题

GET    /api/v1/export/md/{id}    # 下载 MD
GET    /api/v1/export/docx/{id}  # 下载 Word
GET    /api/v1/export/pdf/{id}   # 下载 PDF

GET    /api/v1/settings           # 用户设置
PUT    /api/v1/settings           # 更新设置
```

## 环境变量

| 变量 | 说明 |
|------|------|
| SECRET_KEY | JWT 签名密钥 |
| DATABASE_URL | 数据库连接 |
| LLM_PROVIDER | openai / deepseek / qwen |
| LLM_API_KEY | LLM API Key |
| DASHSCOPE_API_KEY | 阿里云 Paraformer API Key |
| SMTP_HOST/PORT/USER/PASSWORD | 邮件配置 |
| LLM_MOCK | 模拟 LLM（开发） |
| SPEECH_MOCK | 模拟语音转写（开发） |

## 文档

- [系统架构设计](docs/architecture.md)
- [API 文档](docs/api.md)
- [数据库设计](docs/database.md)
- [部署说明](docs/deployment.md)

## License

MIT — 计算机软件综合实训项目
