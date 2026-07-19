import { useEffect, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { useAuth } from "./_app";
import { meetingsApi } from "@/lib/api";

export default function Dashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const [meetings, setMeetings] = useState<any[]>([]);
  const [stats, setStats] = useState({ monthMeetings: 0, totalActions: 0, doneActions: 0, total: 0 });

  useEffect(() => {
    meetingsApi.list({ page: "1", page_size: "4" })
      .then((d: any) => setMeetings(d.data?.items || d.items || []))
      .catch(() => {});
    meetingsApi.list({ page: "1", page_size: "1" })
      .then((d: any) => setStats((s) => ({ ...s, total: d.data?.total || d.total || 0 })))
      .catch(() => {});
    // Fetch dashboard stats
    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api/v1'}/dashboard`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    })
      .then(r => r.json())
      .then((d: any) => setStats(s => ({
        ...s,
        monthMeetings: d.month_meetings || 0,
        totalActions: d.total_actions || 0,
        doneActions: d.done_actions || 0,
      })))
      .catch(() => {});
  }, []);

  const today = new Date();
  const todayStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`;
  const weekdays = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

  return (
    <>
      <Head><title>MeetMind — 仪表盘</title></Head>

      <div className="content-header" style={{ marginBottom: "var(--space-xl)" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-2xl)", fontWeight: 700, letterSpacing: "-0.015em" }}>
          你好，{user?.username || "用户"}
        </h1>
        <p style={{ color: "var(--muted)", fontSize: "var(--text-md)", marginTop: "var(--space-xs)" }}>
          {todayStr} · {weekdays[today.getDay()]} · 共 {stats.total} 场会议
        </p>
      </div>

      {/* Stat Grid */}
      <div className="stat-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "var(--space-md)", marginBottom: "var(--space-xl)" }}>
        {[
          { icon: "monitor", color: "var(--accent-lt)", iconColor: "var(--accent)", value: stats.total, label: "累计会议", change: `本月 ${stats.monthMeetings} 场` },
          { icon: "check", color: "oklch(94% 0.04 145)", iconColor: "var(--success)", value: stats.totalActions, label: "行动项", change: `${stats.doneActions} 项已完成` },
          { icon: "trend", color: "oklch(94% 0.05 80)", iconColor: "var(--warning)", value: meetings.length, label: "近期会议", change: `共 ${stats.total} 场` },
          { icon: "clock", color: "oklch(94% 0.03 265)", iconColor: "var(--accent)", value: stats.totalActions > 0 ? `${Math.round(stats.doneActions / Math.max(stats.totalActions, 1) * 100)}%` : "—", label: "完成率", change: stats.totalActions > 0 ? "行动项完成率" : "生成纪要后显示" },
        ].map((stat, i) => (
          <div key={i} className="card stat-card" style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", padding: "var(--space-lg)" }}>
            <div className="stat-icon" style={{ width: 40, height: 40, borderRadius: "var(--radius-sm)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "var(--space-sm)", background: stat.color }}>
              <svg viewBox="0 0 24 24" fill="none" stroke={stat.iconColor} strokeWidth="2" style={{ width: 20, height: 20 }}>
                {stat.icon === "monitor" && <><rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></>}
                {stat.icon === "clock" && <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>}
                {stat.icon === "check" && <path d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />}
                {stat.icon === "trend" && <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></>}
              </svg>
            </div>
            <div className="stat-value" style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-3xl)", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1 }}>{stat.value}</div>
            <div className="stat-label" style={{ color: "var(--muted)", fontSize: "var(--text-sm)", marginTop: "var(--space-xs)" }}>{stat.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: "var(--space-xl)", alignItems: "start" }}>
        {/* Recent Meetings */}
        <div>
          <div className="section-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "var(--space-md)" }}>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-lg)", fontWeight: 600, letterSpacing: "-0.01em" }}>近期会议</h2>
            <a href="#" onClick={(e) => { e.preventDefault(); router.push("/library"); }} style={{ fontSize: "var(--text-sm)", fontWeight: 500, color: "var(--accent)" }}>
              查看全部 →
            </a>
          </div>
          {meetings.map((m: any) => (
            <div
              key={m.id}
              className="meeting-row"
              onClick={() => router.push(`/meeting/${m.id}`)}
              style={{
                display: "flex", alignItems: "center", gap: "var(--space-md)",
                padding: "var(--space-md) var(--space-lg)",
                border: "1px solid var(--border)", borderRadius: "var(--radius-md)",
                background: "var(--surface)", marginBottom: "var(--space-sm)",
                cursor: "pointer", transition: "all var(--transition)",
              }}
            >
              <div className="meeting-date" style={{ width: 52, textAlign: "center", flexShrink: 0 }}>
                <div style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-xl)", fontWeight: 700 }}>{m.meeting_date?.split("-")[2] || "—"}</div>
                <div style={{ fontSize: "var(--text-xs)", color: "var(--muted)", marginTop: 2 }}>
                  {(() => {
                    const months = ["1月","2月","3月","4月","5月","6月","7月","8月","9月","10月","11月","12月"];
                    const mon = parseInt(m.meeting_date?.split("-")[1] || "0");
                    return months[mon - 1] || "";
                  })()}
                </div>
              </div>
              <div className="meeting-info" style={{ flex: 1, minWidth: 0 }}>
                <h3 style={{ fontSize: "var(--text-md)", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.title}</h3>
                <div className="meta" style={{ fontSize: "var(--text-sm)", color: "var(--muted)", marginTop: 2, display: "flex", gap: "var(--space-md)" }}>
                  <span>{m.source_type}</span>
                </div>
              </div>
              <span className={`badge ${m.status === "done" ? "badge-success" : "badge-accent"}`} style={{
                display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 10px", borderRadius: 20,
                fontSize: "var(--text-xs)", fontWeight: 600,
                background: m.status === "done" ? "var(--success-bg)" : "var(--accent-lt)",
                color: m.status === "done" ? "var(--success)" : "var(--accent)",
              }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", flexShrink: 0, background: m.status === "done" ? "var(--success)" : "var(--warning)" }} />
                {m.status === "done" ? "已完成" : m.status}
              </span>
            </div>
          ))}
        </div>

        {/* Right column */}
        <div>
          <div className="section-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "var(--space-md)" }}>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-lg)", fontWeight: 600 }}>快捷操作</h2>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-sm)" }}>
            <button className="btn btn-primary" onClick={() => router.push("/new?mode=record")} style={{
              width: "100%", justifyContent: "center", display: "inline-flex", alignItems: "center", gap: "var(--space-sm)",
              padding: "8px 16px", borderRadius: "var(--radius-sm)", fontSize: "var(--text-sm)", fontWeight: 600,
              background: "var(--accent)", color: "#fff", border: "none", cursor: "pointer", height: 36,
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 16, height: 16 }}>
                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" />
              </svg>
              录制新会议
            </button>
            <button className="btn btn-secondary" onClick={() => router.push("/new?mode=upload")} style={{
              width: "100%", justifyContent: "center", display: "inline-flex", alignItems: "center", gap: "var(--space-sm)",
              padding: "8px 16px", borderRadius: "var(--radius-sm)", fontSize: "var(--text-sm)", fontWeight: 600,
              background: "var(--bg)", color: "var(--fg)", border: "1px solid var(--border)", cursor: "pointer", height: 36,
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 16, height: 16 }}>
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              上传音频文件
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
