"""
语音转写服务 — 阿里云百炼 Fun-ASR 实时语音识别。

使用 DashScope Recognition API (fun-asr-realtime)。
支持本地文件直传，无需 OSS。
"""

import logging
from pathlib import Path

from app.config import get_settings
from app.models.meeting import Meeting

logger = logging.getLogger(__name__)
settings = get_settings()


async def transcribe(meeting: Meeting) -> str:
    """对会议音频执行语音转写。"""
    if meeting.source_type != "audio":
        raise ValueError(f"仅支持音频文件转写，当前类型: {meeting.source_type}")

    meeting_dir = settings.upload_path / str(meeting.user_id) / str(meeting.id)
    audio_files = list(meeting_dir.glob("*"))
    if not audio_files:
        raise FileNotFoundError(f"音频文件不存在: {meeting_dir}")

    audio_path = audio_files[0]
    logger.info(f"Transcribing: {audio_path}")

    if settings.SPEECH_MOCK:
        return _mock_transcribe(meeting)

    return _real_transcribe(audio_path)


def _real_transcribe(audio_path: Path) -> str:
    """
    阿里云百炼 Fun-ASR 实时语音识别 — 非流式调用。

    使用 Recognition.call() 传入本地文件路径，
    同步阻塞返回完整识别结果。无需 OSS。
    """
    import dashscope
    from dashscope.audio.asr import Recognition
    from http import HTTPStatus

    dashscope.api_key = settings.DASHSCOPE_API_KEY
    if settings.DASHSCOPE_API_SECRET:
        dashscope.api_secret = settings.DASHSCOPE_API_SECRET

    # 检测音频格式和采样率
    audio_format, sample_rate = _detect_audio_params(audio_path)
    api_path = audio_path

    # 尝试1: 直接调用
    logger.info(f"Recognition.call: format={audio_format} rate={sample_rate}")
    recognition = Recognition(
        model="fun-asr-realtime",
        format=audio_format,
        sample_rate=sample_rate,
        callback=None,
    )
    result = recognition.call(str(api_path))

    # 尝试2: 直接失败 → ffmpeg 转 WAV 16kHz mono 重试
    if result.status_code != HTTPStatus.OK:
        err_msg = str(result.message)
        logger.info(f"Direct call failed: {err_msg}, trying ffmpeg convert...")
        try:
            api_path = _convert_to_wav(audio_path)
        except RuntimeError as e:
            raise RuntimeError(
                f"音频识别失败({err_msg})。需安装 ffmpeg: https://ffmpeg.org"
            )
        recognition2 = Recognition(
            model="fun-asr-realtime",
            format="wav",
            sample_rate=16000,
            callback=None,
        )
        result = recognition2.call(str(api_path))

    if result.status_code == HTTPStatus.OK:
        sentence = result.get_sentence()
        text = sentence.get("text", "") if isinstance(sentence, dict) else ""
        if not text and isinstance(sentence, list):
            text = " ".join(s.get("text", "") for s in sentence)
        logger.info(f"Recognition done: {len(text)} chars")
        return text
    else:
        raise RuntimeError(
            f"语音识别失败: code={result.status_code}, message={result.message}"
        )


def _detect_audio_params(audio_path: Path) -> tuple[str, int]:
    """
    检测音频文件的格式和采样率。

    WAV 文件通过 wave 模块读取 header。
    其他格式用扩展名推断，采样率默认 16000。
    """
    ext = audio_path.suffix.lower().lstrip(".")

    # 格式映射
    format_map = {
        "wav": "wav", "mp3": "mp3", "m4a": "aac",
        "flac": "wav", "opus": "opus", "aac": "aac",
        "amr": "amr", "speex": "speex", "pcm": "pcm",
        "webm": "opus",
    }
    audio_format = format_map.get(ext, "wav")

    # 对 WAV 文件读取实际采样率
    sample_rate = 16000
    if ext == "wav":
        try:
            import wave
            with wave.open(str(audio_path), "rb") as wf:
                sample_rate = wf.getframerate()
                channels = wf.getnchannels()
            logger.info(f"WAV detected: {sample_rate}Hz, {channels}ch")
        except Exception:
            logger.warning(f"Cannot parse WAV header, using default 16000Hz")

    return audio_format, sample_rate


def _convert_to_wav(audio_path: Path) -> Path:
    """
    用 ffmpeg 将音频转为 WAV (16kHz/mono/PCM)。

    Fun-ASR 原生支持 wav/mp3/pcm，M4A/FLAC 等需先转换。
    """
    import subprocess
    import shutil

    # 检查 ffmpeg 是否可用（多个常见路径）
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        # 搜索 winget / 常见安装路径
        base = Path.home() / "AppData/Local/Microsoft/WinGet/Packages"
        candidates = list(base.glob("*FFmpeg*/ffmpeg-*/bin/ffmpeg.exe"))
        if candidates:
            ffmpeg = str(candidates[0])
        if not ffmpeg:
            for p in [Path("C:/Program Files/ffmpeg/bin/ffmpeg.exe"), Path("C:/ffmpeg/bin/ffmpeg.exe")]:
                if p.exists():
                    ffmpeg = str(p)
                    break

    if not ffmpeg:
        raise RuntimeError(
            "需 ffmpeg 转换音频格式。"
            "请运行: winget install ffmpeg  或访问 https://ffmpeg.org"
        )

    output_path = audio_path.with_suffix(".tmp.wav")
    logger.info(f"Converting {audio_path.name} → WAV 16kHz mono...")

    result = subprocess.run(
        [
            ffmpeg, "-y", "-i", str(audio_path),
            "-ar", "16000", "-ac", "1", "-sample_fmt", "s16",
            str(output_path),
        ],
        capture_output=True, text=True, timeout=60,
    )

    if result.returncode != 0:
        stderr = result.stderr[-200:] if result.stderr else "unknown"
        raise RuntimeError(f"音频转换失败: {stderr}")

    logger.info(f"Converted: {output_path.stat().st_size} bytes")
    return output_path


def _mock_transcribe(meeting: Meeting) -> str:
    """Mock 转写 — 生成模拟中文会议文本。"""
    import random

    speakers = ["主持人", "张明华", "王雨晴", "陈思远", "赵天宇", "李晓萌"]
    phrases = [
        "我这边已经完成了第一版方案，等下可以分享一下。",
        "这个方案还需要再细化一下，尤其是异常处理的部分。",
        "时间上我觉得下周可以出一个初版，大家看看再给反馈。",
        "上周的性能优化效果很明显，接口响应时间降了40%。",
        "移动端的适配方案我已经画了草图，会后发到群里。",
        "需要跟产品那边再确认一下优先级，不能所有都做。",
        "我建议先做一个MVP版本，验证核心流程，再逐步完善。",
        "这块的风险主要是第三方服务的稳定性，需要加降级策略。",
        "代码review我昨天做完了，有几个点需要对齐一下。",
        "这个数据口径需要统一一下，目前两个系统算出来的不一致。",
    ]

    lines = []
    for i in range(random.randint(8, 15)):
        speaker = random.choice(speakers)
        phrase = random.choice(phrases)
        minutes = i * 3 + random.randint(0, 2)
        ts = f"00:{minutes:02d}:00"
        lines.append(f"[{ts}] {speaker}: {phrase}")

    text = "\n".join(lines)
    logger.info(f"Mock transcription: {len(text)} chars")
    return text
