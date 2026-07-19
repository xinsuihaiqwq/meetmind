import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import { meetingsApi, actionItemsApi, issuesApi, getExportURL } from "@/lib/api";

export default function MeetingDetail() {
  const router = useRouter();
  const { id } = router.query;
  const [meeting, setMeeting] = useState<any>(null);
  const [actionItems, setActionItems] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"transcript" | "summary" | "actions">("summary");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    meetingsApi.get(Number(id))
      .then((d: any) => {
        const m = d.data?.meeting || d.meeting || d;
        setMeeting(m);
        setActionItems(d.data?.action_items || d.action_items || []);
        setIssues(d.data?.issues || d.issues || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "加载失败");
        setLoading(false);
      });
  }, [id]);

  const toggleActionItem = (itemId: number, newStatus: string) => {
    actionItemsApi.patch(itemId, { status: newStatus })
      .then(() => {
        setActionItems((prev) =>
          prev.map((ai) => (ai.id === itemId ? { ...ai, status: newStatus } : ai))
        );
      })
      .catch(() => {});
  };

  const handleExport = (fmt: "md" | "docx") => {
    if (!id || !meeting) return;

    // MD: 浏览器直接生成，无需网络
    if (fmt === "md") {
      let md = "";
      if (summaryData?.markdown) {
        md = summaryData.markdown;
      } else if (meeting.summary) {
        try { const s = JSON.parse(meeting.summary); md = s.markdown || ""; } catch {}
      }
      if (!md && meeting.raw_text) md = `# ${meeting.title}\n\n${meeting.raw_text}`;
      if (!md) md = `# ${meeting.title}\n\n暂无内容`;
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url;
      a.download = `${meeting.title}_纪要.md`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return;
    }

    // DOCX: 后端生成
    const token = localStorage.getItem("token");
    window.open(`${getExportURL(fmt, Number(id))}?token=${token}`, "_blank");
  };

  if (loading) {
    return <p style={{ color: "var(--muted)", padding: "var(--space-2xl)" }}>加载中...</p>;
  }
  if (error || !meeting) {
    return <p style={{ color: "var(--danger)", padding: "var(--space-2xl)" }}>{error || "会议不存在"}</p>;
  }

  // Parse summary JSON
  let summaryData: any = null;
  if (meeting.summary) {
    try {
      summaryData = JSON.parse(meeting.summary);
    } catch {}
  }

  return (
    <>
      <Head><title>MeetMind — {meeting.title}</title></Head>

      {/* Back button */}
      <button className="btn btn-ghost" onClick={() => router.push("/")} style={{
        display: "inline-flex", alignItems: "center", gap: "var(--space-sm)",
        padding: "8px 12px", color: "var(--muted)", fontSize: "var(--text-sm)",
        fontWeight: 500, background: "none", border: "none", cursor: "pointer",
        marginBottom: "var(--space-md)",
      }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 14, height: 14 }}>
          <polyline points="15 18 9 12 15 6" />
        </svg>
        返回仪表盘
      </button>

      {/* Header Card */}
      <div className="meeting-header-card" style={{
        padding: "var(--space-xl)", background: "var(--surface)",
        border: "1px solid var(--border)", borderRadius: "var(--radius-lg)",
        marginBottom: "var(--space-lg)",
      }}>
        <div style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-xl)", fontWeight: 700, letterSpacing: "-0.015em", marginBottom: "var(--space-sm)" }}>
          {meeting.title}
        </div>
        <div className="mh-meta" style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-lg)", fontSize: "var(--text-sm)", color: "var(--muted)" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 14, height: 14 }}><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
            {meeting.meeting_date}{meeting.start_time ? ` ${meeting.start_time}` : ""}{meeting.end_time ? `–${meeting.end_time}` : ""}
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 14, height: 14 }}><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /></svg>
            {meeting.host ? `${meeting.host}（主持人）` : "未提及"}
          </span>
          <span className={`badge ${meeting.status === "done" ? "badge-success" : "badge-accent"}`} style={{
            display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 10px", borderRadius: 20,
            fontSize: "var(--text-xs)", fontWeight: 600,
            background: meeting.status === "done" ? "var(--success-bg)" : "var(--accent-lt)",
            color: meeting.status === "done" ? "var(--success)" : "var(--accent)",
          }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", flexShrink: 0, background: meeting.status === "done" ? "var(--success)" : "var(--warning)" }} />
            {meeting.status === "done" ? "已完成" : meeting.status}
          </span>
        </div>
      </div>

      {/* Export Buttons */}
      <div style={{ display: "flex", gap: "var(--space-sm)", marginBottom: "var(--space-lg)" }}>
        {(["md", "docx"] as const).map((fmt) => (
          <button key={fmt} onClick={() => handleExport(fmt)} className="btn btn-secondary" style={{
            display: "inline-flex", alignItems: "center", gap: "var(--space-sm)", padding: "6px 14px",
            borderRadius: "var(--radius-sm)", fontSize: "var(--text-sm)", fontWeight: 600,
            background: "var(--bg)", color: "var(--fg)", border: "1px solid var(--border)", cursor: "pointer",
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 14, height: 14 }}>
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            导出 {fmt.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Tabs */}
      <div className="tabs" style={{ display: "flex", gap: "var(--space-xs)", borderBottom: "1px solid var(--border)", marginBottom: "var(--space-lg)" }}>
        {([
          { key: "transcript", label: "转录文本" },
          { key: "summary", label: "AI 摘要" },
          { key: "actions", label: `行动项 (${actionItems.length})` },
        ] as const).map((tab) => (
          <button
            key={tab.key}
            className={`tab-btn ${activeTab === tab.key ? "active" : ""}`}
            onClick={() => setActiveTab(tab.key)}
            style={{
              padding: "10px 16px", fontSize: "var(--text-sm)", fontWeight: activeTab === tab.key ? 600 : 500,
              color: activeTab === tab.key ? "var(--accent)" : "var(--muted)",
              borderBottom: activeTab === tab.key ? "2px solid var(--accent)" : "2px solid transparent",
              marginBottom: -1, background: "none", cursor: "pointer",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "transcript" && (
        <div>
          {(meeting.raw_text || "").split("\n").filter(Boolean).map((line: string, i: number) => {
            const match = line.match(/^\[?(\d{2}:\d{2}(?::\d{2})?)\]?\s*(.+?)[：:]\s*(.+)/);
            if (match) {
              return (
                <div key={i} className="transcript-item" style={{ display: "flex", gap: "var(--space-md)", padding: "var(--space-md)", borderRadius: "var(--radius-md)", marginBottom: "var(--space-sm)" }}>
                  <div className="transcript-time" style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)", color: "var(--muted)", width: 48, flexShrink: 0, textAlign: "right", paddingTop: 2 }}>
                    {match[1]}
                  </div>
                  <div className="transcript-body" style={{ flex: 1 }}>
                    <div className="transcript-speaker" style={{ fontWeight: 600, fontSize: "var(--text-sm)", marginBottom: 2 }}>{match[2]}</div>
                    <div className="transcript-text" style={{ fontSize: "var(--text-base)", lineHeight: 1.7 }}>{match[3]}</div>
                  </div>
                </div>
              );
            }
            return (
              <p key={i} style={{ color: "var(--fg)", lineHeight: 1.7, marginBottom: "var(--space-sm)" }}>{line}</p>
            );
          })}
          {(!meeting.raw_text || meeting.raw_text.trim().length === 0) && (
            <p style={{ color: "var(--muted)", padding: "var(--space-xl)", textAlign: "center" }}>
              暂无转录文本。{meeting.source_type === "audio" ? "请先完成语音转写。" : ""}
            </p>
          )}
        </div>
      )}

      {activeTab === "summary" && (
        <div>
          {summaryData ? (
            <>
              {summaryData.sections?.discussion?.length > 0 && (
                <div className="summary-block" style={{ padding: "var(--space-lg)", background: "var(--bg)", borderRadius: "var(--radius-md)", marginBottom: "var(--space-md)" }}>
                  <h4 style={{ fontSize: "var(--text-sm)", fontWeight: 600, marginBottom: "var(--space-sm)", color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.04em" }}>讨论内容</h4>
                  {summaryData.sections.discussion.map((d: any, i: number) => (
                    <div key={i} style={{ marginBottom: "var(--space-sm)" }}>
                      <strong>{d.topic}</strong>
                      <p style={{ color: "var(--fg)", lineHeight: 1.7, marginTop: 4 }}>{d.content}</p>
                    </div>
                  ))}
                </div>
              )}
              {summaryData.sections?.decisions?.length > 0 && (
                <div className="summary-block" style={{ padding: "var(--space-lg)", background: "var(--bg)", borderRadius: "var(--radius-md)", marginBottom: "var(--space-md)" }}>
                  <h4 style={{ fontSize: "var(--text-sm)", fontWeight: 600, marginBottom: "var(--space-sm)", color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.04em" }}>关键决策</h4>
                  <ul style={{ paddingLeft: "var(--space-lg)" }}>
                    {summaryData.sections.decisions.map((d: string, i: number) => (
                      <li key={i} style={{ fontSize: "var(--text-base)", lineHeight: 2, color: "var(--fg)" }}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
              {summaryData.sections?.risks?.length > 0 && (
                <div className="summary-block" style={{ padding: "var(--space-lg)", background: "var(--bg)", borderRadius: "var(--radius-md)", marginBottom: "var(--space-md)" }}>
                  <h4 style={{ fontSize: "var(--text-sm)", fontWeight: 600, marginBottom: "var(--space-sm)", color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.04em" }}>风险与关注点</h4>
                  <ul style={{ paddingLeft: "var(--space-lg)" }}>
                    {summaryData.sections.risks.map((r: string, i: number) => (
                      <li key={i} style={{ fontSize: "var(--text-base)", lineHeight: 2, color: "var(--fg)" }}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
              {(!summaryData.sections?.discussion?.length && !summaryData.sections?.decisions?.length && !summaryData.sections?.risks?.length) && (
                <div className="summary-block" style={{ padding: "var(--space-lg)", background: "var(--bg)", borderRadius: "var(--radius-md)", marginBottom: "var(--space-md)" }}>
                  <p style={{ lineHeight: 1.8, color: "var(--fg)" }}>{summaryData.markdown?.replace(/#/g, "").slice(0, 500) || "暂无可显示的摘要内容"}</p>
                </div>
              )}
            </>
          ) : (
            <p style={{ color: "var(--muted)", padding: "var(--space-xl)", textAlign: "center" }}>
              暂无 AI 摘要。请先点击「开始分析」生成纪要。
            </p>
          )}
        </div>
      )}

      {activeTab === "actions" && (
        <div>
          {actionItems.map((ai) => (
            <div key={ai.id} className="action-item" style={{
              display: "flex", alignItems: "flex-start", gap: "var(--space-md)",
              padding: "var(--space-md)", border: "1px solid var(--border)",
              borderRadius: "var(--radius-md)", marginBottom: "var(--space-sm)",
              background: "var(--surface)",
            }}>
              <div
                className={`action-check ${ai.status === "done" ? "done" : ""}`}
                onClick={() => toggleActionItem(ai.id, ai.status === "done" ? "pending" : "done")}
                style={{
                  width: 20, height: 20, borderRadius: "50%", border: "2px solid var(--border)",
                  flexShrink: 0, marginTop: 2, cursor: "pointer",
                  background: ai.status === "done" ? "var(--success)" : "transparent",
                  borderColor: ai.status === "done" ? "var(--success)" : "var(--border)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}
              >
                {ai.status === "done" && (
                  <span style={{ color: "#fff", fontSize: 11, lineHeight: 1 }}>✓</span>
                )}
              </div>
              <div className="action-info" style={{ flex: 1 }}>
                <div className="action-title" style={{ fontWeight: 600, fontSize: "var(--text-base)", textDecoration: ai.status === "done" ? "line-through" : "none", opacity: ai.status === "done" ? 0.6 : 1 }}>
                  {ai.task}
                </div>
                <div className="action-meta" style={{ fontSize: "var(--text-sm)", color: "var(--muted)", marginTop: 2 }}>
                  {ai.owner || "未明确"} · 截止 {ai.deadline || "未明确"} · <span style={{ fontWeight: 600, color: ai.priority === "high" ? "var(--danger)" : ai.priority === "low" ? "var(--muted)" : "var(--warning)" }}>{ai.priority}</span>
                </div>
              </div>
            </div>
          ))}
          {issues.length > 0 && (
            <div className="summary-block" style={{ padding: "var(--space-lg)", background: "var(--bg)", borderRadius: "var(--radius-md)", marginTop: "var(--space-lg)" }}>
              <h4 style={{ fontSize: "var(--text-sm)", fontWeight: 600, marginBottom: "var(--space-sm)", color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.04em" }}>遗留问题</h4>
              <ul style={{ paddingLeft: "var(--space-lg)" }}>
                {issues.map((iss) => (
                  <li key={iss.id} style={{ fontSize: "var(--text-base)", lineHeight: 2, color: "var(--fg)" }}>
                    [{iss.category === "risk" ? "风险" : iss.category === "decision_pending" ? "待决策" : iss.category === "need_discuss" ? "待讨论" : "其他"}] {iss.content}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {actionItems.length === 0 && (
            <p style={{ color: "var(--muted)", padding: "var(--space-xl)", textAlign: "center" }}>
              暂无行动项
            </p>
          )}
        </div>
      )}
    </>
  );
}
