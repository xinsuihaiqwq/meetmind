import { useEffect, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { meetingsApi, BASE_URL } from "@/lib/api";

const STATUS_FILTERS = [
  { key: "", label: "全部" },
  { key: "done", label: "已完成" },
  { key: "transcribed", label: "已转写" },
  { key: "uploaded", label: "待处理" },
];

export default function Library() {
  const router = useRouter();
  const [meetings, setMeetings] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [activeFilter, setActiveFilter] = useState("");
  const [activeType, setActiveType] = useState("");
  const [typeOptions, setTypeOptions] = useState<string[]>([]);
  const searchQuery = (router.query.search as string) || "";

  useEffect(() => {
    const token = localStorage.getItem("token");
    fetch(`${BASE_URL}/meeting-types`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json()).then(setTypeOptions).catch(() => {});
  }, []);

  const fetchMeetings = (filter: string, type: string, search: string) => {
    const params: Record<string, string> = {};
    if (filter) params.status = filter;
    if (type) params.meeting_type = type;
    if (search) params.search = search;
    meetingsApi.list(params)
      .then((d: any) => {
        setMeetings(d.data?.items || d.items || []);
        setTotal(d.data?.total || d.total || 0);
      })
      .catch(() => {});
  };

  useEffect(() => { fetchMeetings(activeFilter, activeType, searchQuery); }, [activeFilter, activeType, searchQuery, router.query]);

  return (
    <>
      <Head><title>MeetMind — 会议库</title></Head>

      <div className="content-header" style={{ marginBottom: "var(--space-xl)" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-2xl)", fontWeight: 700, letterSpacing: "-0.015em" }}>
          会议库
        </h1>
        <p style={{ color: "var(--muted)", fontSize: "var(--text-md)", marginTop: "var(--space-xs)" }}>
          共 {total} 场会议{searchQuery ? ` · 搜索: "${searchQuery}"` : ""}
        </p>
      </div>

      {/* Status Filters */}
      <div style={{ display: "flex", gap: "var(--space-sm)", marginBottom: "var(--space-sm)", flexWrap: "wrap" }}>
        <span style={{ fontSize: "var(--text-xs)", color: "var(--muted)", alignSelf: "center" }}>状态:</span>
        {STATUS_FILTERS.map((f) => (
          <button key={f.key} onClick={() => setActiveFilter(f.key)} style={{
            padding: "6px 14px", borderRadius: 20, fontSize: "var(--text-sm)", fontWeight: activeFilter === f.key ? 600 : 400,
            border: "1px solid var(--border)", cursor: "pointer",
            background: activeFilter === f.key ? "var(--accent)" : "transparent",
            color: activeFilter === f.key ? "#fff" : "var(--muted)",
          }}>{f.label}</button>
        ))}
      </div>
      {/* Type Filters */}
      <div style={{ display: "flex", gap: "var(--space-sm)", marginBottom: "var(--space-lg)", flexWrap: "wrap" }}>
        <span style={{ fontSize: "var(--text-xs)", color: "var(--muted)", alignSelf: "center" }}>类型:</span>
        {typeOptions.map((t: string) => (
          <button key={t} onClick={() => setActiveType(activeType === t ? "" : t)} style={{
            padding: "6px 14px", borderRadius: 20, fontSize: "var(--text-sm)", fontWeight: activeType === t ? 600 : 400,
            border: "1px solid var(--border)", cursor: "pointer",
            background: activeType === t ? "var(--accent)" : "transparent",
            color: activeType === t ? "#fff" : "var(--muted)",
          }}>{t}</button>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "var(--space-md)" }}>
        {meetings.map((m) => (
          <div key={m.id} className="library-card"
            style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", padding: "var(--space-lg)", transition: "all var(--transition)", position: "relative" }}>
            <button onClick={async (e) => {
              e.stopPropagation();
              if (!confirm(`删除会议「${m.title}」？`)) return;
              await meetingsApi.delete(m.id);
              fetchMeetings(activeFilter, activeType, searchQuery);
            }} style={{
              position: "absolute", top: 8, right: 8,
              background: "none", border: "none", cursor: "pointer",
              fontSize: "var(--text-sm)", opacity: 0.3, color: "var(--danger)",
            }} title="删除">✕</button>
            <div onClick={() => router.push(`/meeting/${m.id}`)} style={{ cursor: "pointer" }}>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)", color: "var(--muted)", marginBottom: "var(--space-sm)" }}>
              {m.meeting_date}
            </div>
            <h3 style={{ fontSize: "var(--text-md)", fontWeight: 600, marginBottom: "var(--space-sm)" }}>{m.title}</h3>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-md)", fontSize: "var(--text-sm)", color: "var(--muted)" }}>
              <span style={{ background: "var(--accent-lt)", color: "var(--accent)", padding: "1px 8px", borderRadius: 10, fontSize: 10 }}>{m.meeting_type || "其他"}</span>
              <span>{m.source_type}</span>
              <span style={{
                padding: "2px 8px", borderRadius: 20, fontSize: 10, fontWeight: 600,
                background: m.status === "done" ? "var(--success-bg)" : "var(--accent-lt)",
                color: m.status === "done" ? "var(--success)" : "var(--accent)",
              }}>
                {m.status === "done" ? "已完成" : m.status === "transcribed" ? "已转写" : m.status === "uploaded" ? "待处理" : m.status}
              </span>
            </div>
            </div>
          </div>
        ))}
        {meetings.length === 0 && (
          <p style={{ color: "var(--muted)", gridColumn: "1/-1", textAlign: "center", padding: "var(--space-2xl)" }}>
            {searchQuery ? `没有找到包含"${searchQuery}"的会议` : "暂无会议记录"}
          </p>
        )}
      </div>
    </>
  );
}
