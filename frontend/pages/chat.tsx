import { useEffect, useState, useRef } from "react";
import Head from "next/head";
import { conversationsApi, knowledgeApi } from "@/lib/api";

export default function Chat() {
  const [convs, setConvs] = useState<any[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [kbDocs, setKbDocs] = useState<any[]>([]);
  const [kbOpen, setKbOpen] = useState(false);

  const fetchKbDocs = () => { knowledgeApi.list().then((d: any) => setKbDocs(d.data || d || [])).catch(() => {}); };
  useEffect(() => { fetchKbDocs(); }, []);

  const handleKbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await knowledgeApi.upload(file, file.name);
      fetchKbDocs();
    } catch (err: any) { alert("上传失败: " + (err.message || "")); }
  };
  const [convTitle, setConvTitle] = useState("");
  const [searchEnabled, setSearchEnabled] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    conversationsApi.list().then((d: any) => setConvs(d.data || d || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (activeId) {
      conversationsApi.getMessages(activeId).then((d: any) => setMessages(d.data || d || [])).catch(() => {});
    } else {
      setMessages([]);
    }
  }, [activeId]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const handleNew = async () => {
    try {
      const res: any = await conversationsApi.create("新对话");
      const c = res.data || res;
      setConvs((prev) => [c, ...prev]);
      setActiveId(c.id);
      setConvTitle(c.title);
    } catch (e: any) { alert("创建失败: " + (e.message || "")); }
  };

  const handleSend = async () => {
    if (!input.trim() || !activeId || loading) return;
    const msg = input;
    setInput("");
    setLoading(true);
    // Optimistic user message
    setMessages((prev) => [...prev, { id: Date.now(), role: "user", content: msg }]);
    try {
      const res: any = await conversationsApi.chat(activeId, msg, searchEnabled);
      const data = res.data || res;
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== data.user_message?.id),
        data.user_message,
        data.assistant_message,
      ].filter(Boolean));
      // Refresh conv list title
      conversationsApi.list().then((d: any) => setConvs(d.data || d || [])).catch(() => {});
    } catch (e: any) {
      alert("发送失败: " + (e.message || ""));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("删除此对话？")) return;
    await conversationsApi.delete(id);
    setConvs((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) { setActiveId(null); setMessages([]); }
  };

  const handleExport = async (fmt: "md" | "json") => {
    if (!activeId) return;
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(conversationsApi.exportURL(activeId, fmt), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `conversation.${fmt}`;
      document.body.appendChild(a); a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e: any) {
      alert("导出失败: " + (e.message || ""));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  return (
    <>
      <Head><title>MeetMind — AI 智能体</title></Head>
      <div style={{ display: "flex", height: "calc(100vh - var(--topbar-h) - var(--space-2xl) * 2)", gap: 0 }}>
        {/* Left: Conversation List */}
        <div style={{
          width: 280, flexShrink: 0, borderRight: "1px solid var(--border)",
          display: "flex", flexDirection: "column", background: "var(--surface)",
          borderRadius: "var(--radius-md) 0 0 var(--radius-md)",
        }}>
          <div style={{ padding: "var(--space-md)", borderBottom: "1px solid var(--border)" }}>
            <button onClick={handleNew} style={{
              width: "100%", padding: "8px 16px", borderRadius: "var(--radius-sm)",
              background: "var(--accent)", color: "#fff", fontWeight: 600, border: "none",
              cursor: "pointer", fontSize: "var(--text-sm)",
            }}>
              + 新对话
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "var(--space-sm)" }}>
            {convs.map((c) => (
              <div key={c.id} style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "10px 12px", borderRadius: "var(--radius-sm)", cursor: "pointer",
                background: activeId === c.id ? "var(--accent-lt)" : "transparent",
                marginBottom: 4, transition: "all var(--transition)",
              }}>
                <div onClick={() => { setActiveId(c.id); setConvTitle(c.title); }} style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: "var(--text-sm)", fontWeight: activeId === c.id ? 600 : 400,
                    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                    color: activeId === c.id ? "var(--accent)" : "var(--fg)",
                  }}>
                    📁 {c.title}
                  </div>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--muted)", marginTop: 2 }}>
                    {c.message_count || 0} 条消息
                  </div>
                </div>
                <button onClick={(e) => { e.stopPropagation(); handleDelete(c.id); }} style={{
                  background: "none", border: "none", color: "var(--muted)", cursor: "pointer",
                  fontSize: "var(--text-xs)", padding: "2px 6px", opacity: 0.5,
                }} title="删除">
                  🗑
                </button>
              </div>
            ))}
          </div>

          {/* Knowledge Base */}
          <div style={{ borderTop: "1px solid var(--border)", padding: "var(--space-sm)" }}>
            <div onClick={() => { setKbOpen(!kbOpen); fetchKbDocs(); }} style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "8px 12px", cursor: "pointer", borderRadius: "var(--radius-sm)",
              fontSize: "var(--text-sm)", fontWeight: 600, color: "var(--muted)",
            }}>
              <span>📚 知识库 {kbDocs.length > 0 ? `(${kbDocs.length})` : ""}</span>
              <span>{kbOpen ? "▾" : "▸"}</span>
            </div>
            {kbOpen && (
              <div style={{ padding: "0 8px" }}>
                <label style={{
                  display: "block", padding: "6px 12px", borderRadius: "var(--radius-sm)",
                  border: "1px dashed var(--border)", textAlign: "center", cursor: "pointer",
                  fontSize: "var(--text-xs)", color: "var(--muted)", marginBottom: "var(--space-sm)",
                }}>
                  + 上传文档
                  <input type="file" hidden accept=".txt,.pdf,.docx,.md" onChange={handleKbUpload} />
                </label>
                {kbDocs.map((d: any) => (
                  <div key={d.title} style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    padding: "4px 8px", fontSize: "var(--text-xs)", color: "var(--fg)",
                  }}>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
                      📄 {d.title}
                    </span>
                    <button onClick={async () => {
                      await knowledgeApi.delete(d.title);
                      fetchKbDocs();
                    }} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "var(--text-xs)", opacity: 0.5 }}>✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Chat Area */}
        <div style={{
          flex: 1, display: "flex", flexDirection: "column",
          background: "var(--surface)", borderRadius: "0 var(--radius-md) var(--radius-md) 0",
          border: "1px solid var(--border)", borderLeft: "none",
        }}>
          {/* Header */}
          <div style={{
            padding: "var(--space-md) var(--space-lg)", borderBottom: "1px solid var(--border)",
            display: "flex", alignItems: "center", justifyContent: "space-between",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-md)" }}>
              <h3 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>
                {activeId ? (convTitle || "新对话") : "选择一个对话或创建新对话"}
              </h3>
            </div>
            </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: "auto", padding: "var(--space-lg)" }}>
            {messages.map((m) => (
              <div key={m.id} style={{
                display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start",
                marginBottom: "var(--space-md)",
              }}>
                <div style={{
                  maxWidth: "75%", padding: "var(--space-md)", borderRadius: "var(--radius-md)",
                  background: m.role === "user" ? "var(--accent-lt)" : "var(--bg)",
                  color: "var(--fg)", fontSize: "var(--text-base)", lineHeight: 1.7,
                  whiteSpace: "pre-wrap", wordBreak: "break-word",
                }}>
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ textAlign: "center", color: "var(--muted)", padding: "var(--space-md)" }}>
                AI 思考中...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          {activeId && (
            <div style={{
              padding: "var(--space-md) var(--space-lg)", borderTop: "1px solid var(--border)",
              display: "flex", gap: "var(--space-sm)",
            }}>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入消息... (Enter 发送)"
                rows={2}
                style={{ flex: 1, resize: "none", fontFamily: "inherit" }}
                disabled={loading}
              />
              <button onClick={handleSend} disabled={loading || !input.trim()} style={{
                padding: "8px 20px", borderRadius: "var(--radius-sm)", fontWeight: 600,
                background: loading ? "var(--border)" : "var(--accent)",
                color: "#fff", border: "none", cursor: loading ? "not-allowed" : "pointer",
                fontSize: "var(--text-sm)", alignSelf: "flex-end",
              }}>
                发送
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
