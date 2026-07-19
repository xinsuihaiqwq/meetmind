# MeetMind 数据库设计

> 数据库: SQLite (开发) / MySQL (生产) | ORM: SQLAlchemy 2.0 async

---

## ER 图

```
User ──1:1── UserSettings
  │
  │ 1:N
  │
Meeting ──1:N── ActionItem
  │
  │ 1:N
  │
Issue
```

---

## 表结构

### users

| 列 | 类型 | 说明 |
|----|------|------|
| id | INTEGER PK | 自增 |
| email | VARCHAR(255) UNIQUE NOT NULL | 登录邮箱 |
| username | VARCHAR(100) NOT NULL | 显示名称 |
| hashed_password | VARCHAR(255) NOT NULL | bcrypt hash |
| avatar_initial | VARCHAR(1) NOT NULL | 头像首字母 |
| created_at | DATETIME DEFAULT NOW | |

### user_settings

| 列 | 类型 | 默认值 | 说明 |
|----|------|--------|------|
| user_id | INTEGER PK FK | — | 1:1 |
| summary_level | VARCHAR(16) | detailed | detailed/standard/concise |
| auto_action_items | BOOLEAN | TRUE | |
| speaker_id | BOOLEAN | TRUE | |
| email_summary | BOOLEAN | TRUE | |
| email_action_deadline | BOOLEAN | TRUE | |
| email_weekly_report | BOOLEAN | FALSE | |
| created_at | DATETIME | NOW | |
| updated_at | DATETIME | NOW ON UPDATE | |

### meetings

| 列 | 类型 | 说明 |
|----|------|------|
| id | INTEGER PK | |
| user_id | INTEGER FK NOT NULL | |
| title | VARCHAR(255) NOT NULL | |
| meeting_date | DATE NOT NULL | |
| start_time | TIME NULL | |
| end_time | TIME NULL | |
| host | VARCHAR(100) NULL | |
| participants | TEXT(JSON) NULL | |
| raw_text | TEXT NULL | 转写/导入全文 |
| summary | TEXT(JSON) NULL | 结构化纪要 |
| source_type | VARCHAR(20) NOT NULL | audio/text/wechat/feishu/tencent_meeting/docx |
| source_filename | VARCHAR(500) NULL | |
| status | VARCHAR(20) DEFAULT uploaded | 状态机 |
| created_at | DATETIME | |
| updated_at | DATETIME | |

### action_items

| 列 | 类型 | 说明 |
|----|------|------|
| id | INTEGER PK | |
| meeting_id | INTEGER FK CASCADE | |
| owner | VARCHAR(100) NULL | 负责人，「未明确」=无法识别 |
| task | TEXT NOT NULL | |
| deadline | VARCHAR(100) NULL | 「未明确」或日期 |
| priority | VARCHAR(10) DEFAULT medium | high/medium/low |
| status | VARCHAR(20) DEFAULT pending | pending/in_progress/done |
| created_at | DATETIME | |

### issues

| 列 | 类型 | 说明 |
|----|------|------|
| id | INTEGER PK | |
| meeting_id | INTEGER FK CASCADE | |
| content | TEXT NOT NULL | |
| category | VARCHAR(30) DEFAULT other | decision_pending/need_discuss/risk/other |
| status | VARCHAR(10) DEFAULT open | open/resolved |
| created_at | DATETIME | |

---

## summary JSON 结构

```json
{
  "markdown": "# 完整 Markdown 纪要",
  "sections": {
    "basic_info": {
      "topic": "会议主题",
      "time": "YYYY-MM-DD HH:MM",
      "host": "主持人",
      "participants": ["姓名1", "姓名2"]
    },
    "discussion": [
      {"topic": "话题名", "content": "要点摘要"}
    ],
    "decisions": ["决策"],
    "risks": ["风险"],
    "pending_confirmations": ["待确认"]
  }
}
```

---

## 状态机

```
uploaded → (audio → transcribing → transcribed) → summarizing → done
                                                       ↓
                                                    error
```

---

## 索引

| 表 | 索引 |
|----|------|
| users | email UNIQUE |
| meetings | user_id + created_at DESC |
| meetings | status |
| action_items | meeting_id |
| issues | meeting_id |
