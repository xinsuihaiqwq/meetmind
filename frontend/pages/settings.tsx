import { useEffect, useState } from "react";
import Head from "next/head";
import { settingsApi, authApi } from "@/lib/api";
import { useAuth } from "./_app";

const SECTIONS = [
  { key: "profile", label: "个人资料" },
  { key: "notifications", label: "通知偏好" },
  { key: "ai", label: "AI 设置" },
];

export default function Settings() {
  const { user, login: updateAuthUser } = useAuth();
  const [activeSection, setActiveSection] = useState("profile");
  const [settings, setSettings] = useState<any>(null);
  const [profile, setProfile] = useState({ username: "", email: "" });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    settingsApi.get()
      .then((d: any) => setSettings(d.data || d))
      .catch(() => setSettings({
        summary_level: "detailed",
        auto_action_items: true,
        speaker_id: true,
        email_summary: true,
        email_action_deadline: true,
        email_weekly_report: false,
      }));
    if (user) {
      setProfile({ username: user.username, email: user.email });
    }
  }, [user]);

  const update = (key: string, value: any) => {
    setSettings((prev: any) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSave = async () => {
    if (!settings) return;
    const token = localStorage.getItem("token");
    try {
      // 保存 UserSettings
      await settingsApi.update(settings);
      // 保存个人资料
      const profileRes: any = await authApi.updateMe({
        username: profile.username,
        email: profile.email,
      });
      // 更新 AuthContext 中的 user
      if (token && profileRes.user) {
        updateAuthUser(token, profileRes.user);
      } else if (token && profileRes.data) {
        updateAuthUser(token, profileRes.data);
      } else if (token) {
        const meRes: any = await authApi.me();
        const u = meRes.data || meRes;
        updateAuthUser(token, u);
      }
      setSaved(true);
    } catch (err: any) {
      alert("保存失败: " + (err.message || ""));
    }
  };

  if (!settings) return <p style={{ color: "var(--muted)", padding: "var(--space-2xl)" }}>加载中...</p>;

  return (
    <>
      <Head><title>MeetMind — 设置</title></Head>

      <div className="content-header" style={{ marginBottom: "var(--space-xl)" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-2xl)", fontWeight: 700, letterSpacing: "-0.015em" }}>设置</h1>
        <p style={{ color: "var(--muted)", fontSize: "var(--text-md)", marginTop: "var(--space-xs)" }}>管理账户、偏好和 AI 配置</p>
      </div>

      <div style={{ display: "flex", gap: "var(--space-xl)" }}>
        <nav style={{ width: 200, display: "flex", flexDirection: "column", gap: "var(--space-xs)", flexShrink: 0 }}>
          {SECTIONS.map((s) => (
            <a key={s.key} href="#" onClick={(e) => { e.preventDefault(); setActiveSection(s.key); }} style={{
              padding: "8px 12px", borderRadius: "var(--radius-sm)", fontSize: "var(--text-sm)", color: activeSection === s.key ? "var(--accent)" : "var(--muted)", fontWeight: activeSection === s.key ? 600 : 500, background: activeSection === s.key ? "var(--accent-lt)" : "transparent", textDecoration: "none",
            }}>
              {s.label}
            </a>
          ))}
        </nav>

        <div style={{ flex: 1 }}>
          <div className="card" style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", padding: "var(--space-lg)" }}>
            {activeSection === "profile" && (
              <div style={{ marginBottom: "var(--space-xl)" }}>
                <h3 style={{ fontSize: "var(--text-md)", fontWeight: 600, marginBottom: "var(--space-md)" }}>个人资料</h3>
                {[
                  { label: "用户名", desc: "显示在会议摘要和参与者列表中", value: profile.username, key: "username" },
                  { label: "邮箱", desc: "用于接收会议提醒和摘要", value: profile.email, key: "email" },
                ].map((row) => (
                  <div key={row.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "var(--space-md) 0", borderBottom: "1px solid var(--border)", gap: "var(--space-lg)" }}>
                    <div>
                      <div style={{ fontWeight: 500 }}>{row.label}</div>
                      <div style={{ fontSize: "var(--text-sm)", color: "var(--muted)", marginTop: 2 }}>{row.desc}</div>
                    </div>
                    <input
                      type={row.key === "email" ? "email" : "text"}
                      value={row.value}
                      onChange={(e) => { setProfile((p) => ({ ...p, [row.key]: e.target.value })); setSaved(false); }}
                      style={{ width: 240 }}
                    />
                  </div>
                ))}
              </div>
            )}

            {activeSection === "notifications" && (
              <div style={{ marginBottom: "var(--space-xl)" }}>
                <h3 style={{ fontSize: "var(--text-md)", fontWeight: 600, marginBottom: "var(--space-md)" }}>通知偏好</h3>
                {[
                  { label: "会议摘要就绪通知", desc: "AI 生成摘要后发送提醒", key: "email_summary" },
                  { label: "行动项到期提醒", desc: "行动项截止前 24 小时提醒", key: "email_action_deadline" },
                  { label: "每周报告", desc: "每周日发送会议统计报告", key: "email_weekly_report" },
                ].map((row) => (
                  <div key={row.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "var(--space-md) 0", borderBottom: "1px solid var(--border)", gap: "var(--space-lg)" }}>
                    <div>
                      <div style={{ fontWeight: 500 }}>{row.label}</div>
                      <div style={{ fontSize: "var(--text-sm)", color: "var(--muted)", marginTop: 2 }}>{row.desc}</div>
                    </div>
                    <div onClick={() => update(row.key, !settings[row.key])} style={{
                      width: 44, height: 24, borderRadius: 12, cursor: "pointer", flexShrink: 0, position: "relative",
                      background: settings[row.key] ? "var(--accent)" : "var(--border)", transition: "background var(--transition)",
                    }}>
                      <div style={{
                        width: 20, height: 20, borderRadius: "50%", background: "#fff", position: "absolute", top: 2,
                        left: settings[row.key] ? 22 : 2, transition: "left var(--transition)", boxShadow: "0 1px 3px rgba(0,0,0,0.15)",
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeSection === "ai" && (
              <div style={{ marginBottom: "var(--space-xl)" }}>
                <h3 style={{ fontSize: "var(--text-md)", fontWeight: 600, marginBottom: "var(--space-md)" }}>AI 配置</h3>
                {[
                  { label: "摘要详细程度", desc: "控制 AI 摘要的长度和深度", type: "select", key: "summary_level", options: [
                    { value: "detailed", label: "详细" },
                    { value: "standard", label: "标准" },
                    { value: "concise", label: "简洁" },
                  ]},
                  { label: "自动识别行动项", desc: "从转录中自动提取待办事项", type: "toggle", key: "auto_action_items" },
                  { label: "发言人识别", desc: "自动区分不同发言人", type: "toggle", key: "speaker_id" },
                ].map((row: any) => (
                  <div key={row.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "var(--space-md) 0", borderBottom: "1px solid var(--border)", gap: "var(--space-lg)" }}>
                    <div>
                      <div style={{ fontWeight: 500 }}>{row.label}</div>
                      <div style={{ fontSize: "var(--text-sm)", color: "var(--muted)", marginTop: 2 }}>{row.desc}</div>
                    </div>
                    {row.type === "select" ? (
                      <select value={settings[row.key] || "detailed"} onChange={(e) => update(row.key, e.target.value)} style={{ width: 200 }}>
                        {row.options?.map((o: any) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    ) : (
                      <div onClick={() => update(row.key, !settings[row.key])} style={{
                        width: 44, height: 24, borderRadius: 12, cursor: "pointer", flexShrink: 0, position: "relative",
                        background: settings[row.key] ? "var(--accent)" : "var(--border)", transition: "background var(--transition)",
                      }}>
                        <div style={{
                          width: 20, height: 20, borderRadius: "50%", background: "#fff", position: "absolute", top: 2,
                          left: settings[row.key] ? 22 : 2, transition: "left var(--transition)", boxShadow: "0 1px 3px rgba(0,0,0,0.15)",
                        }} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: "var(--space-lg)", display: "flex", gap: "var(--space-md)" }}>
              <button onClick={handleSave} style={{
                display: "inline-flex", alignItems: "center", gap: "var(--space-sm)", padding: "8px 16px",
                borderRadius: "var(--radius-sm)", fontSize: "var(--text-sm)", fontWeight: 600,
                background: "var(--accent)", color: "#fff", border: "none", cursor: "pointer", height: 36,
              }}>
                {saved ? "已保存 ✓" : "保存更改"}
              </button>
              <button onClick={() => {
                if (user) setProfile({ username: user.username, email: user.email });
                settingsApi.get().then((d: any) => setSettings(d.data || d)).catch(() => {});
                setSaved(false);
              }} style={{
                display: "inline-flex", alignItems: "center", gap: "var(--space-sm)", padding: "8px 16px",
                borderRadius: "var(--radius-sm)", fontSize: "var(--text-sm)", fontWeight: 600,
                background: "var(--bg)", color: "var(--fg)", border: "1px solid var(--border)", cursor: "pointer", height: 36,
              }}>
                恢复默认
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
