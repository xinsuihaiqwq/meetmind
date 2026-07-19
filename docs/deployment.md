# MeetMind 部署说明

## 开发环境

### 后端

```bash
cd backend
python -m venv venv
source venv/Scripts/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env

# Mock 模式（无需外部 API）
# .env: LLM_MOCK=true, SPEECH_MOCK=true
uvicorn app.main:app --reload --port 8000
```

### 前端

```bash
cd frontend
npm install
cp .env.local.example .env.local
# .env.local: NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
npm run dev
```

## Docker Compose

```yaml
version: "3.8"
services:
  backend:
    build: ./backend
    ports: ["8000:8000"]
    volumes:
      - ./uploads:/app/uploads
      - ./data:/app/data
    env_file: ./backend/.env

  frontend:
    build: ./frontend
    ports: ["3000:3000"]
    depends_on: [backend]
```

## 生产部署

### 数据库切换 MySQL

```bash
# .env
DATABASE_URL=mysql+aiomysql://user:password@localhost:3306/meetmind

# 安装驱动
pip install aiomysql
```

### Nginx 反向代理

```nginx
server {
    listen 80;
    server_name meetmind.example.com;

    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
    }
}
```

### 中文字体（PDF 导出）

```bash
# Linux
apt install fonts-noto-cjk
# 修改 export_service.py 中的字体注册为思源黑体
```

## Mock 模式

开发期无需真实 API Key：

| 环境变量 | 效果 |
|----------|------|
| LLM_MOCK=true | 返回模拟 AI 分析结果 |
| SPEECH_MOCK=true | 返回模拟语音转写文本 |
| SMTP_USER 为空 | 跳过邮件发送 |
