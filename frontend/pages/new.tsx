import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import { processApi } from "@/lib/api";

type InputMode = "text" | "file" | "audio";
type Step = "idle" | "uploading" | "transcribing" | "summarizing" | "done";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";

export default function NewMeeting() {
  const router = useRouter();
  const initialMode = (router.query.mode as InputMode) || "text";
  const [mode, setMode] = useState<InputMode>(initialMode);

  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState("");
  const [title, setTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState(new Date().toISOString().split("T")[0]);
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("");
  const [host, setHost] = useState("");
  const [meetingType, setMeetingType] = useState("其他");
  const [customType, setCustomType] = useState("");
  const [typeOptions, setTypeOptions] = useState(["项目评审", "周例会", "需求讨论", "技术方案", "客户演示", "其他"]);
  const [step, setStep] = useState<Step>("idle");
  const [meetingId, setMeetingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  // Audio recording
  const [recording, setRecording] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const [audioSource, setAudioSource] = useState<"mic" | "system">("system");
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => { return () => { if (timerRef.current) clearInterval(timerRef.current); }; }, []);

  const startRecording = async () => {
    try {
      let stream: MediaStream;
      if (audioSource === "system") {
        stream = await (navigator.mediaDevices as any).getDisplayMedia({ video: true, audio: true });
        stream.getVideoTracks().forEach((t: MediaStreamTrack) => t.stop());
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });
      mediaRecorder.current = recorder;
      chunks.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunks.current, { type: "audio/webm" });
        setFile(new File([blob], "recording.webm", { type: "audio/webm" }));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.start();
      setRecording(true); setRecordTime(0);
      timerRef.current = setInterval(() => setRecordTime((t) => t + 1), 1000);
    } catch { alert("无法访问音频设备，请检查权限"); }
  };

  const stopRecording = () => {
    mediaRecorder.current?.stop();
    setRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) setFile(f);
  };

  const handleStart = async () => {
    if (!title.trim()) { setError("请填写会议标题"); return; }
    setError("");

    if (mode === "text") {
      // Direct text upload
      if (!rawText.trim()) { setError("请输入会议文字内容"); return; }
      setStep("summarizing");
      try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${BASE}/upload-text`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ title, meeting_date: meetingDate, raw_text: rawText, meeting_type: customType || meetingType, start_time: startTime || null, end_time: endTime || null, host: host || null }),
        });
        if (!res.ok) { const e = await res.json(); throw new Error(e.detail || "Upload failed"); }
        const d = await res.json();
        const mid = d.id || d.data?.id;
        setMeetingId(mid);
        await processApi.summarize(mid);
        setStep("done");
        setTimeout(() => router.push(`/meeting/${mid}`), 1500);
      } catch (err: any) { setError(err.message || "处理失败"); setStep("idle"); }
      return;
    }

    // File/Audio upload
    if (!file) { setError(mode === "audio" ? "请先录制音频" : "请选择文件"); return; }
    setStep("uploading");
    try {
      const fd = new FormData();
      fd.append("file", file); fd.append("title", title); fd.append("meeting_date", meetingDate);
      fd.append("meeting_type", customType || meetingType);
      if (startTime) fd.append("start_time", startTime);
      if (endTime) fd.append("end_time", endTime);
      if (host) fd.append("host", host);
      const uploadRes: any = await processApi.upload(fd);
      const mid = uploadRes.data?.id || uploadRes.id;
      setMeetingId(mid);
      const isAudio = ["wav", "mp3", "m4a", "flac", "webm"].some((t) => file.name.toLowerCase().endsWith(t));
      if (isAudio) { setStep("transcribing"); await processApi.transcribe(mid); }
      setStep("summarizing");
      await processApi.summarize(mid);
      setStep("done");
      setTimeout(() => router.push(`/meeting/${mid}`), 1500);
    } catch (err: any) { setError(err.message || "处理失败"); setStep("idle"); }
  };

  const steps: { key: Step; label: string }[] = [
    { key: "uploading", label: "上传中" },
    { key: "transcribing", label: "转写中" },
    { key: "summarizing", label: "AI 分析中" },
    { key: "done", label: "完成" },
  ];

  const MODES: { key: InputMode; label: string; icon: string }[] = [
    { key: "text", label: "文本输入", icon: "📝" },
    { key: "file", label: "文件上传", icon: "📁" },
    { key: "audio", label: "音频录制", icon: "🎙️" },
  ];

  return (
    <>
      <Head><title>MeetMind — 新建会议</title></Head>
      <div className="content-header" style={{ marginBottom: "var(--space-xl)" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-2xl)", fontWeight: 700 }}>新建会议</h1>
        <p style={{ color: "var(--muted)", fontSize: "var(--text-md)", marginTop: "var(--space-xs)" }}>选择输入方式，填写会议信息，AI 自动生成纪要</p>
      </div>

      <div style={{ maxWidth: 720 }}>
        {/* Mode Tabs */}
        <div className="tabs" style={{ display: "flex", gap: 0, borderBottom: "1px solid var(--border)", marginBottom: "var(--space-xl)" }}>
          {MODES.map((m) => (
            <button
              key={m.key}
              onClick={() => { setMode(m.key); setError(""); }}
              style={{
                padding: "10px 24px", fontSize: "var(--text-base)", fontWeight: mode === m.key ? 600 : 400,
                color: mode === m.key ? "var(--accent)" : "var(--muted)",
                borderBottom: mode === m.key ? "2px solid var(--accent)" : "2px solid transparent",
                marginBottom: -1, background: "none", cursor: "pointer",
              }}
            >
              {m.icon} {m.label}
            </button>
          ))}
        </div>

        {/* Mode: Text Input */}
        {mode === "text" && (
          <div style={{ marginBottom: "var(--space-xl)" }}>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="在此粘贴或输入会议全文...&#10;&#10;支持格式：&#10;  张三：我觉得方案A更好&#10;  李四：同意，下周开始执行&#10;&#10;也可以粘贴聊天记录或转录文本"
              style={{
                width: "100%", minHeight: 280, padding: "var(--space-md)",
                borderRadius: "var(--radius-md)", border: "1px solid var(--border)",
                fontFamily: "var(--font-body)", fontSize: "var(--text-base)", lineHeight: 1.8,
                resize: "vertical", background: "var(--surface)",
              }}
            />
            <p style={{ color: "var(--muted)", fontSize: "var(--text-xs)", marginTop: "var(--space-sm)" }}>
              已输入 {rawText.length} 字符
            </p>
          </div>
        )}

        {/* Mode: File Upload */}
        {mode === "file" && (
          <>
            <div className="upload-zone" onDrop={handleDrop} onDragOver={(e) => e.preventDefault()} onClick={() => fileRef.current?.click()}
              style={{ border: "2px dashed var(--border)", borderRadius: "var(--radius-lg)", padding: "var(--space-3xl)", textAlign: "center", cursor: "pointer", background: "var(--bg)", marginBottom: "var(--space-xl)" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ width: 48, height: 48, color: "var(--muted)", margin: "0 auto var(--space-md)" }}>
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <h3 style={{ fontSize: "var(--text-lg)", fontWeight: 600, marginBottom: "var(--space-xs)" }}>{file ? file.name : "拖拽文件到此处"}</h3>
              <p style={{ color: "var(--muted)", fontSize: "var(--text-sm)" }}>MP3 / WAV / M4A / FLAC / TXT / DOCX / JSON · 最大 500MB</p>
            </div>
            <input ref={fileRef} type="file" hidden onChange={(e) => { if (e.target.files?.[0]) setFile(e.target.files[0]); }} />
          </>
        )}

        {/* Mode: Audio Recording */}
        {mode === "audio" && (
          <div style={{ marginBottom: "var(--space-xl)" }}>
            <div style={{
              border: "2px dashed var(--border)", borderRadius: "var(--radius-lg)", padding: "var(--space-2xl)", textAlign: "center",
              background: recording ? "var(--danger-bg)" : file ? "var(--success-bg)" : "var(--bg)",
              borderColor: recording ? "var(--danger)" : file ? "var(--success)" : "var(--border)",
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke={recording ? "var(--danger)" : file ? "var(--success)" : "var(--muted)"} strokeWidth="1.5" style={{ width: 48, height: 48, margin: "0 auto var(--space-md)" }}>
                <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" /><path d="M19 10v2a7 7 0 01-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" />
              </svg>
              {recording ? (
                <>
                  <h3 style={{ fontSize: "var(--text-lg)", fontWeight: 600, color: "var(--danger)" }}>录制中...</h3>
                  <div style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-3xl)", fontWeight: 700, margin: "var(--space-md) 0", color: "var(--danger)" }}>{formatTime(recordTime)}</div>
                  <button onClick={stopRecording} style={{ padding: "12px 32px", borderRadius: "var(--radius-md)", fontWeight: 600, fontSize: "var(--text-md)", background: "var(--danger)", color: "#fff", border: "none", cursor: "pointer" }}>停止录制</button>
                </>
              ) : file ? (
                <>
                  <h3 style={{ fontSize: "var(--text-lg)", fontWeight: 600, color: "var(--success)" }}>录制完成</h3>
                  <p style={{ color: "var(--muted)", marginTop: "var(--space-xs)" }}>时长 {formatTime(recordTime)} · 点击下方"开始分析"提交</p>
                  <button onClick={() => { setFile(null); setRecordTime(0); }} style={{ marginTop: "var(--space-md)", padding: "6px 16px", borderRadius: "var(--radius-sm)", fontSize: "var(--text-sm)", background: "var(--bg)", border: "1px solid var(--border)", cursor: "pointer" }}>重新录制</button>
                </>
              ) : (
                <>
                  <h3 style={{ fontSize: "var(--text-lg)", fontWeight: 600 }}>点击开始录制</h3>
                  <p style={{ color: "var(--muted)", fontSize: "var(--text-sm)", marginBottom: "var(--space-sm)" }}>{audioSource === "system" ? "将捕获系统音频（电脑播放的声音）" : "将使用麦克风录制"}</p>
                  <div style={{ display: "flex", gap: "var(--space-sm)", justifyContent: "center", marginBottom: "var(--space-md)" }}>
                    <button onClick={() => setAudioSource("mic")} style={{ padding: "4px 14px", borderRadius: 20, fontSize: "var(--text-xs)", fontWeight: audioSource === "mic" ? 600 : 400, background: audioSource === "mic" ? "var(--accent)" : "var(--bg)", color: audioSource === "mic" ? "#fff" : "var(--fg)", border: "1px solid var(--border)", cursor: "pointer" }}>麦克风</button>
                    <button onClick={() => setAudioSource("system")} style={{ padding: "4px 14px", borderRadius: 20, fontSize: "var(--text-xs)", fontWeight: audioSource === "system" ? 600 : 400, background: audioSource === "system" ? "var(--accent)" : "var(--bg)", color: audioSource === "system" ? "#fff" : "var(--fg)", border: "1px solid var(--border)", cursor: "pointer" }}>系统音频</button>
                  </div>
                  <button onClick={startRecording} style={{ padding: "12px 32px", borderRadius: "var(--radius-md)", fontWeight: 600, fontSize: "var(--text-md)", background: "var(--danger)", color: "#fff", border: "none", cursor: "pointer" }}>开始录制</button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Form (shared across all modes) */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-lg)", marginBottom: "var(--space-xl)" }}>
          <div className="form-group" style={{ gridColumn: "1/-1", display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>会议标题 *</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="输入会议名称…" style={{ width: "100%" }} />
          </div>
          <div className="form-group" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>日期</label>
            <input type="date" value={meetingDate} onChange={(e) => setMeetingDate(e.target.value)} />
          </div>
          <div className="form-group" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>时间</label>
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div className="form-group" style={{ gridColumn: "1/-1", display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>会议类型</label>
            <div style={{ display: "flex", gap: "var(--space-sm)", flexWrap: "wrap", alignItems: "center" }}>
              {typeOptions.map((t) => (
                <button key={t} type="button" onClick={() => { setMeetingType(t); setCustomType(""); }}
                  style={{ padding: "4px 12px", borderRadius: 20, fontSize: "var(--text-xs)", fontWeight: meetingType === t && !customType ? 600 : 400, background: meetingType === t && !customType ? "var(--accent)" : "var(--bg)", color: meetingType === t && !customType ? "#fff" : "var(--muted)", border: "1px solid var(--border)", cursor: "pointer" }}>
                  {t}
                </button>
              ))}
              <input type="text" value={customType} onChange={(e) => { setCustomType(e.target.value); setMeetingType(""); }}
                placeholder="自定义…" style={{ width: 100, padding: "4px 10px", fontSize: "var(--text-xs)", borderRadius: 20 }} />
            </div>
          </div>
          <div className="form-group" style={{ gridColumn: "1/-1", display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>主持人（选填）</label>
            <input type="text" value={host} onChange={(e) => setHost(e.target.value)} placeholder="主持人姓名…" />
          </div>
        </div>

        {error && <div style={{ padding: "var(--space-sm) var(--space-md)", background: "var(--danger-bg)", color: "var(--danger)", borderRadius: "var(--radius-sm)", marginBottom: "var(--space-md)", fontSize: "var(--text-sm)" }}>{error}</div>}

        {step !== "idle" && (
          <div style={{ display: "flex", gap: "var(--space-md)", marginBottom: "var(--space-xl)", alignItems: "center" }}>
            {steps.map((s, i) => {
              const currentIdx = steps.findIndex((st) => st.key === step);
              const done = i < currentIdx || (i === currentIdx && step === "done");
              const active = i === currentIdx;
              return (
                <div key={s.key} style={{ display: "flex", alignItems: "center", gap: "var(--space-sm)", fontSize: "var(--text-sm)", color: done ? "var(--success)" : active ? "var(--accent)" : "var(--muted)", fontWeight: active ? 600 : 400 }}>
                  <span style={{ width: 20, height: 20, borderRadius: "50%", border: `2px solid ${done ? "var(--success)" : active ? "var(--accent)" : "var(--border)"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>{done ? "✓" : i + 1}</span>
                  {s.label}
                  {i < steps.length - 1 && <span style={{ marginLeft: 8, color: "var(--border)" }}>→</span>}
                </div>
              );
            })}
          </div>
        )}

        <div style={{ display: "flex", gap: "var(--space-md)" }}>
          <button onClick={handleStart} disabled={step !== "idle" && step !== "done"}
            style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-sm)", padding: "8px 16px", borderRadius: "var(--radius-sm)", fontSize: "var(--text-sm)", fontWeight: 600, background: "var(--accent)", color: "#fff", border: "none", cursor: "pointer", height: 36, opacity: (step !== "idle" && step !== "done") ? 0.6 : 1 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 16, height: 16 }}><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" /></svg>
            {step === "done" ? "查看会议" : "开始分析"}
          </button>
        </div>
      </div>
    </>
  );
}
