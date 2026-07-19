"""
LLM 调用服务 — OpenAI SDK 封装。

支持:
- 多供应商: OpenAI / DeepSeek / Qwen（统一 OpenAI 兼容接口）
- JSON 响应自动解析 + 重试
- Mock 模式（开发期无需 API Key）
"""

import json
import logging
import re

from app.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


class LLMError(Exception):
    """LLM 调用失败。"""
    pass


async def call_llm(prompt: str, enable_search: bool = False) -> str:
    """
    调用 LLM，返回原始文本响应。

    支持 mock 模式。enable_search=True 开启 DeepSeek 联网搜索。
    """
    if settings.LLM_MOCK:
        logger.info("LLM_MOCK=true, returning mock response")
        return _mock_response(prompt)

    return await _real_call(prompt, enable_search=enable_search)


async def call_llm_json(prompt: str, max_retries: int = 1) -> dict | list:
    """
    调用 LLM 并解析 JSON 响应。

    流程:
    1. call_llm() → 获取原始文本
    2. 提取 ```json ... ``` 或裸 JSON
    3. json.loads 解析
    4. 失败 → 重试（最多 max_retries 次）
    5. 仍失败 → raise LLMError
    """
    last_error = None

    for attempt in range(max_retries + 1):
        try:
            response_text = await call_llm(prompt)
            return _extract_json(response_text)
        except (json.JSONDecodeError, ValueError) as e:
            last_error = e
            logger.warning(f"JSON parse attempt {attempt + 1}/{max_retries + 1} failed: {e}")
            if attempt < max_retries:
                # 重试时追加格式提示
                prompt = prompt + "\n\n**重要提醒：请确保输出严格 JSON 格式，用 ```json 代码块包裹。不要添加任何额外说明文字。**"

    raise LLMError(f"LLM JSON 解析失败（{max_retries + 1} 次尝试）: {last_error}")


async def _real_call(prompt: str, enable_search: bool = False) -> str:
    """
    真实 LLM API 调用。

    使用 OpenAI SDK 兼容接口，支持切换供应商。
    enable_search=True → DeepSeek 联网搜索。
    """
    from openai import AsyncOpenAI

    client = AsyncOpenAI(
        api_key=settings.LLM_API_KEY,
        base_url=settings.llm_base_url,
        timeout=settings.LLM_TIMEOUT,
    )





    try:
        kwargs = {
            "model": settings.LLM_MODEL,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": settings.LLM_TEMPERATURE,
            "max_tokens": settings.LLM_MAX_TOKENS,
        }
        if enable_search and settings.LLM_PROVIDER == "deepseek":
            kwargs["extra_body"] = {"enable_search": True}

        response = await client.chat.completions.create(**kwargs)
    except Exception as e:
        raise LLMError(f"LLM API 调用失败: {e}")

    content = response.choices[0].message.content or ""
    usage = response.usage

    logger.info(
        f"LLM response: tokens_in={usage.prompt_tokens if usage else '?'} "
        f"tokens_out={usage.completion_tokens if usage else '?'} "
        f"response_len={len(content)}"
    )

    return content


def _extract_json(text: str) -> dict | list:
    """
    从 LLM 响应中提取 JSON。

    优先匹配 ```json ... ``` 代码块，其次匹配裸 JSON。
    失败时尝试修复常见的 LLM JSON 格式错误。
    """
    # 方法1: 匹配 ```json ... ``` 代码块
    json_block = re.search(r"```json\s*([\s\S]*?)\s*```", text)
    if json_block:
        raw = json_block.group(1)
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return _repair_json(raw)

    # 方法2: 匹配裸 JSON 数组或对象
    text_stripped = text.strip()
    if text_stripped.startswith("[") or text_stripped.startswith("{"):
        try:
            return json.loads(text_stripped)
        except json.JSONDecodeError:
            return _repair_json(text_stripped)

    raise ValueError(f"未找到 JSON 代码块。响应前 200 字符: {text[:200]}")


def _repair_json(raw: str) -> dict | list:
    """
    修复 LLM 常见的 JSON 格式错误。

    ponytail: 只修最常见的问题 — markdown 中的未转义引号。
    后续如需更健壮的修复，引入 json_repair 库。
    """
    # 尝试修复: markdown 中未转义的双引号（在字符串值内部）
    # 简单策略: 找到所有 \" 模式并确保它们被正确转义
    # ponytail: 暴力方法 — 逐行修复
    logger = logging.getLogger(__name__)

    try:
        # 尝试1: 使用 ast.literal_eval（更宽松）
        import ast
        return ast.literal_eval(raw)
    except (ValueError, SyntaxError):
        pass

    try:
        # 尝试2: 替换常见的 markdown 引号模式
        # 把值内部的未转义引号替换为中文引号
        fixed = re.sub(r'(?<=[^\\])"(?=[^,:}\]])', '"', raw)
        fixed = re.sub(r'(?<=[^,:{\[])"(?=[^,:}\]])', '"', fixed)
        return json.loads(fixed)
    except json.JSONDecodeError:
        pass

    logger.warning(f"JSON repair failed, raw len={len(raw)}")
    # 最后的兜底: 返回空结构
    raise ValueError(
        f"JSON 解析失败，响应长度 {len(raw)} 字符。"
        f"请检查 LLM 输出格式。"
    )


def _mock_response(prompt: str) -> str:
    """
    Mock LLM 响应 — 根据 prompt 内容返回模拟数据。

    用于开发期，无需真实 API Key。
    """
    # 根据 prompt 中的角色设定判断调用类型
    # ponytail: 优先匹配角色关键词，避免 prompt 内容中的词汇干扰
    if "项目经理" in prompt:
        return _mock_action_items()
    elif "风险分析师" in prompt:
        return _mock_issues()
    else:
        return _mock_summary()


def _mock_summary() -> str:
    return """```json
{
  "markdown": "# 测试会议纪要\\n\\n## 基本信息\\n\\n- **会议时间**：未明确\\n- **主持人**：未提及\\n- **参会人员**：未提及\\n\\n---\\n\\n## 讨论内容\\n\\n### 一般讨论\\n\\n本次会议讨论了项目进展相关事项。详细内容请参考原始转录文本。\\n\\n---\\n\\n## 决策事项\\n\\n未提及明确决策\\n\\n---\\n\\n## 风险与关注点\\n\\n- 未提及\\n\\n---\\n\\n## 待确认事项\\n\\n- 未提及",
  "sections": {
    "basic_info": {
      "topic": "测试会议",
      "time": "未明确",
      "host": "未提及",
      "participants": ["未提及"]
    },
    "discussion": [
      {"topic": "一般讨论", "content": "本次会议讨论了项目进展相关事项。"}
    ],
    "decisions": [],
    "risks": [],
    "pending_confirmations": []
  }
}
```"""


def _mock_action_items() -> str:
    return """```json
[
  {"owner": "张明华", "task": "完成性能优化报告", "deadline": "周五", "priority": "medium"},
  {"owner": "王雨晴", "task": "对齐移动端设计规范", "deadline": "周三", "priority": "medium"},
  {"owner": "陈思远", "task": "完成iPad横屏适配", "deadline": "周三", "priority": "medium"},
  {"owner": "赵天宇", "task": "提升AI摘要准确率至95%", "deadline": "2025-07-12", "priority": "high"},
  {"owner": "张明华", "task": "优化P95延迟至300ms以内", "deadline": "2025-07-15", "priority": "medium"}
]
```"""


def _mock_issues() -> str:
    return """```json
[
  {"content": "移动端筛选面板在小屏上的交互方案尚未确定", "category": "decision_pending"},
  {"content": "P95延迟480ms仍有优化空间，目标降至300ms以内", "category": "risk"},
  {"content": "若Q4数据库负载过高，可能需要引入Redis缓存层", "category": "risk"}
]
```"""
