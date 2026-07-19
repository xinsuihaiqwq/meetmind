"""
会议纪要生成 Prompt 模板。

支持详细程度控制: detailed / standard / concise。
"""


def build_summary_prompt(raw_text: str, summary_level: str = "detailed") -> str:
    """
    构建纪要生成 Prompt。

    Args:
        raw_text: 会议全文（转写文本/导入文本/聊天记录）
        summary_level: detailed | standard | concise
    """
    return f"""你是一位专业的会议纪要秘书。你的任务是根据会议全文生成结构化会议纪要。

## 规则（严格遵循）

1. **仅基于给定文本**。如果信息不存在，使用「未提及」或「未明确」。绝不编造、推测、补充任何内容。
0. **JSON 格式**：markdown 字段中的所有双引号必须转义为 `\"`，确保输出是合法的 JSON。
2. **时间格式**：YYYY-MM-DD HH:MM。若无法确定精确时间，写「未明确」。
3. **主题识别**：从讨论内容中提炼会议主题，不超过 30 字。
4. **参会人员**：从文本中提取所有发言人。无法识别姓名时用「发言人1」「发言人2」等。
5. **讨论内容分组**：按话题聚合，每组含话题名 + 要点摘要（2-3 句话）。
6. **决策事项**：只提取明确做出的决定。正在讨论中尚未定论的不列入。
7. **风险与关注点**：提取风险点、未决议题、待确认事项。
8. **禁止**：不编造数据、不补充未提及的信息、不使用模糊的「可能」「大概」。

## 详细程度

当前设定：{_level_description(summary_level)}

## 输出格式

严格输出以下 JSON，用 ```json 代码块包裹。Markdown 中必须使用中文。

```json
{{
  "markdown": "# {{会议主题}}\\n\\n## 基本信息\\n\\n- **会议时间**：{{时间}}\\n- **主持人**：{{主持人}}\\n- **参会人员**：{{人员列表}}\\n\\n---\\n\\n## 讨论内容\\n\\n### {{话题1}}\\n\\n{{内容要点}}\\n\\n### {{话题2}}\\n\\n{{内容要点}}\\n\\n---\\n\\n## 决策事项\\n\\n1. {{决策1}}\\n2. {{决策2}}\\n\\n---\\n\\n## 风险与关注点\\n\\n- {{风险1}}\\n- {{风险2}}\\n\\n---\\n\\n## 待确认事项\\n\\n- {{事项1}}\\n- {{事项2}}",
  "sections": {{
    "basic_info": {{
      "topic": "会议主题",
      "time": "YYYY-MM-DD HH:MM 或 未明确",
      "host": "主持人姓名 或 未提及",
      "participants": ["姓名1", "姓名2"]
    }},
    "discussion": [
      {{"topic": "话题名", "content": "讨论要点摘要"}}
    ],
    "decisions": ["决策描述1", "决策描述2"],
    "risks": ["风险描述1"],
    "pending_confirmations": ["待确认事项1"]
  }}
}}
```

---

会议全文：

{raw_text}"""


def _level_description(level: str) -> str:
    descriptions = {
        "detailed": "详细模式：完整记录每个讨论要点，保留具体数据、时间节点和技术细节。",
        "standard": "标准模式：适度精简，保留关键结论和数据，省略过程性讨论。",
        "concise": "简洁模式：只提取决策、待办事项和风险，省略讨论过程。",
    }
    return descriptions.get(level, descriptions["standard"])
