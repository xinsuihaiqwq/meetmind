import { useEffect, useState } from "react";
import Head from "next/head";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";

export default function Insights() {
  const [insights, setInsights] = useState("");
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [typeFilter, setTypeFilter] = useState("");
  const [typeOptions, setTypeOptions] = useState<string[]>([]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    fetch(`${BASE}/meeting-types`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json()).then(setTypeOptions).catch(() => {});
  }, []);

  const fetchMeetings = async () => {
    const token = localStorage.getItem("token");
    const res = await fetch(`${BASE}/meetings?page_size=50`, { headers: { Authorization: `Bearer ${token}` } });
    const d = await res.json();
    setMeetings(d.items || d.data?.items || []);
  };

  useEffect(() => { fetchMeetings(); }, []);

  const fetchInsights = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      let url = `${BASE}/insights`;
      const params = [];
      if (selected.length > 0) params.push(`meeting_ids=${selected.join(",")}`);
      if (typeFilter) params.push(`meeting_type=${encodeURIComponent(typeFilter)}`);
      if (params.length > 0) url += "?" + params.join("&");
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      setInsights(d.insights || "");
      setCount(d.meeting_count || 0);
    } catch { setInsights("加载失败"); }
    finally { setLoading(false); }
  };

  const toggleMeeting = (id: number) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  return (
    <>
      <Head><title>MeetMind — AI Insights</title></Head>
      <div className="content-header" style={{ marginBottom: "var(--space-xl)" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-2xl)", fontWeight: 700 }}>
          AI Insights
        </h1>
        <p style={{ color: "var(--muted)", fontSize: "var(--text-md)", marginTop: "var(--space-xs)" }}>
          基于 {count} 场近期会议的智能分析与建议
        </p>
      </div>

      {/* Type Filter */}
      <div style={{ marginBottom: "var(--space-sm)", display: "flex", gap: "var(--space-sm)", flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: "var(--text-xs)", color: "var(--muted)" }}>类型:</span>
        <button onClick={() => setTypeFilter("")} style={{ padding: "4px 14px", borderRadius: 20, fontSize: "var(--text-xs)", border: "1px solid var(--border)", cursor: "pointer", background: !typeFilter ? "var(--accent)" : "var(--bg)", color: !typeFilter ? "#fff" : "var(--muted)" }}>全部</button>
        {typeOptions.map((t: string) => (
          <button key={t} onClick={() => setTypeFilter(typeFilter === t ? "" : t)} style={{ padding: "4px 14px", borderRadius: 20, fontSize: "var(--text-xs)", border: "1px solid var(--border)", cursor: "pointer", background: typeFilter === t ? "var(--accent)" : "var(--bg)", color: typeFilter === t ? "#fff" : "var(--muted)" }}>{t}</button>
        ))}
      </div>
      {/* Meeting Selection */}
      <div style={{ marginBottom: "var(--space-lg)", display: "flex", flexWrap: "wrap", gap: "var(--space-sm)", alignItems: "center" }}>
        <span style={{ fontSize: "var(--text-sm)", color: "var(--muted)", marginRight: "var(--space-sm)" }}>选择会议:</span>
        <button onClick={() => setSelected([])} style={{ padding: "4px 14px", borderRadius: 20, fontSize: "var(--text-xs)", border: "1px solid var(--border)", cursor: "pointer", background: selected.length === 0 ? "var(--accent)" : "var(--bg)", color: selected.length === 0 ? "#fff" : "var(--muted)" }}>
          全部 ({meetings.length})
        </button>
        {meetings.slice(0, 15).map((m: any) => (
          <button key={m.id} onClick={() => toggleMeeting(m.id)} style={{
            padding: "4px 14px", borderRadius: 20, fontSize: "var(--text-xs)", cursor: "pointer",
            border: "1px solid var(--border)", maxWidth: 200,
            background: selected.includes(m.id) ? "var(--accent)" : "var(--bg)",
            color: selected.includes(m.id) ? "#fff" : "var(--muted)",
            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
          }}>
            {m.title}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: "var(--space-md)", marginBottom: "var(--space-xl)" }}>
        <button onClick={fetchInsights} disabled={loading} style={{
          display: "inline-flex", alignItems: "center", gap: "var(--space-sm)", padding: "8px 20px",
          borderRadius: "var(--radius-sm)", fontSize: "var(--text-sm)", fontWeight: 600,
          background: loading ? "var(--border)" : "var(--accent)",
          color: "#fff", border: "none", cursor: loading ? "not-allowed" : "pointer",
        }}>
          {loading ? "AI 分析中..." : "刷新分析"}
        </button>
      </div>

      <div style={{
        background: "var(--surface)", border: "1px solid var(--border)",
        borderRadius: "var(--radius-lg)", padding: "var(--space-2xl)",
        maxWidth: 900, minHeight: 400,
      }}>
        {loading ? (
          <div style={{ textAlign: "center", color: "var(--muted)", padding: "var(--space-2xl)" }}>
            DeepSeek 正在分析你的会议数据...
          </div>
        ) : insights ? (
          <div style={{ lineHeight: 1.9, color: "var(--fg)" }}
            dangerouslySetInnerHTML={{
              __html: insights
                .replace(/^### (.*)/gm, '<h3 style="font-size:var(--text-lg);font-weight:700;margin:var(--space-lg) 0 var(--space-sm);color:var(--accent)">$1</h3>')
                .replace(/^## (.*)/gm, '<h2 style="font-size:var(--text-xl);font-weight:700;margin:var(--space-xl) 0 var(--space-md);border-bottom:2px solid var(--accent-lt);padding-bottom:var(--space-sm)">$1</h2>')
                .replace(/^- (.*)/gm, '<li style="margin-left:var(--space-lg)">$1</li>')
                .replace(/\n\n/g, '<br/><br/>')
            }}
          />
        ) : (
          <p style={{ color: "var(--muted)", textAlign: "center", padding: "var(--space-2xl)" }}>
            点击「刷新分析」生成 AI 洞察
          </p>
        )}
      </div>
    </>
  );
}
