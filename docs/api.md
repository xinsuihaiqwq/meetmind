# MeetMind API 文档

> Base: `/api/v1` | Auth: `Bearer <JWT>` | Content-Type: `application/json`

---

## 认证

### POST /auth/register

注册新用户。自动创建默认 UserSettings。

```
Request:  { "email": "user@example.com", "username": "张三", "password": "123456" }
Response: { "access_token": "...", "token_type": "bearer", "user": {...} }
Errors:   409 邮箱已注册
```

### POST /auth/login

登录获取 JWT Token（24h 有效）。

```
Request:  { "email": "user@example.com", "password": "123456" }
Response: { "access_token": "...", "token_type": "bearer", "user": {...} }
Errors:   401 邮箱或密码错误
```

### GET /auth/me

获取当前登录用户信息。

```
Headers:  Authorization: Bearer <token>
Response: { "id": 1, "email": "...", "username": "...", "avatar_initial": "张" }
Errors:   401 未登录或 Token 过期
```

---

## 上传与处理

### POST /upload

上传会议文件并创建 Meeting。

```
Headers:  Authorization: Bearer <token>
Body:     multipart/form-data
  - file:            (必填) 音频/txt/docx/json/csv
  - title:           (必填) 会议标题
  - meeting_date:    (必填) YYYY-MM-DD
  - start_time:      (可选) HH:MM
  - end_time:        (可选) HH:MM
  - host:            (可选) 主持人

Response: Meeting 对象
Errors:   400 不支持的文件类型 | 413 文件过大
```

支持类型：
| 扩展名 | source_type | 行为 |
|--------|------------|------|
| .wav .mp3 .m4a .flac | audio | 存文件，raw_text 留空 |
| .txt | text | 读取文本 |
| .docx | docx | 提取段落 |
| .json .csv | wechat/feishu/tencent_meeting | 格式化聊天记录 |

### POST /transcribe/{meeting_id}

触发语音转写（仅 audio 类型会议）。

```
Response: Meeting 对象 (status: "transcribed", raw_text 已填充)
Errors:   400 非音频文件 | 400 状态不允许 | 502 API 调用失败
```

### POST /summarize/{meeting_id}

触发 AI 分析生成纪要。并行调用 3 个 LLM Prompt。

```
前置条件: raw_text 非空
Response: Meeting 对象 (status: "done", summary 已填充)
Errors:   400 raw_text 为空 | 502 LLM 调用失败
```

---

## 会议 CRUD

### GET /meetings

分页列表，支持筛选和搜索。

```
Query:    ?page=1&page_size=20&status=done&source_type=audio&search=迭代
Response: {
  "items": [MeetingListItem...],
  "total": 28, "page": 1, "page_size": 20
}
```

### GET /meetings/{meeting_id}

会议详情，含 Action Items 和 Issues。

### PATCH /meetings/{meeting_id}

部分更新会议元数据。

```
Body: { "title": "新标题", "host": "新主持人" }
```

### DELETE /meetings/{meeting_id}

删除会议及关联数据（CASCADE）。

---

## 行动项

### GET /meetings/{meeting_id}/action-items

```
Response: [{ "id": 1, "meeting_id": 1, "owner": "张三", "task": "...",
             "deadline": "周五", "priority": "high", "status": "pending", ... }]
```

### PATCH /action-items/{item_id}

更新行动项（状态/负责人/截止/优先级）。

```
Body:     { "status": "done" }
Response: ActionItem 对象
```

---

## 遗留问题

### GET /meetings/{meeting_id}/issues

```
Response: [{ "id": 1, "meeting_id": 1, "content": "...",
             "category": "risk", "status": "open", ... }]
```

### PATCH /issues/{issue_id}

更新遗留问题状态。

---

## 导出

### GET /export/md/{meeting_id}

下载 Markdown 格式。Response: `Content-Type: text/markdown`

### GET /export/docx/{meeting_id}

下载 Word 格式。Response: `application/vnd.openxmlformats-officedocument.wordprocessingml.document`

### GET /export/pdf/{meeting_id}

下载 PDF 格式。Response: `application/pdf`

---

## 用户设置

### GET /settings

### PUT /settings

```
Body: {
  "summary_level": "detailed|standard|concise",
  "auto_action_items": true,
  "speaker_id": true,
  "email_summary": true,
  "email_action_deadline": true,
  "email_weekly_report": false
}
```

---

## 错误响应格式

```json
{ "detail": "错误描述" }
```

| 状态码 | 含义 |
|--------|------|
| 400 | 请求参数错误 |
| 401 | 未登录或 Token 过期 |
| 403 | 无权访问（归属校验失败） |
| 404 | 资源不存在 |
| 409 | 冲突（邮箱已注册） |
| 413 | 文件过大 |
| 500 | 服务器内部错误 |
| 502 | 外部 API 调用失败 |

---

## Mock 模式

开发期无需真实 API Key：

```bash
# .env
LLM_MOCK=true      # 模拟 LLM 返回
SPEECH_MOCK=true   # 模拟语音转写
```
