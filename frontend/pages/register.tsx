import { useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import Link from "next/link";
import { useAuth } from "./_app";
import { authApi } from "@/lib/api";

export default function Register() {
  const router = useRouter();
  const { user, login } = useAuth();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) { router.push("/"); return null; }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res: any = await authApi.register({ email, username, password });
      login(res.access_token, res.user);
      router.push("/");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "注册失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head><title>MeetMind — 注册</title></Head>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1, width: "100%", background: "var(--bg)" }}>
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "var(--space-2xl)", width: "100%", maxWidth: 400 }}>
          <div style={{ textAlign: "center", marginBottom: "var(--space-xl)" }}>
            <h1 style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-xl)", fontWeight: 700 }}>MeetMind</h1>
            <p style={{ color: "var(--muted)", marginTop: "var(--space-xs)", fontSize: "var(--text-sm)" }}>创建新账户</p>
          </div>
          {error && <div style={{ padding: "var(--space-sm) var(--space-md)", background: "var(--danger-bg)", color: "var(--danger)", borderRadius: "var(--radius-sm)", marginBottom: "var(--space-md)", fontSize: "var(--text-sm)" }}>{error}</div>}
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: "var(--space-md)" }}>
              <label style={{ fontWeight: 600, fontSize: "var(--text-sm)", display: "block", marginBottom: 6 }}>用户名</label>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="输入用户名" required style={{ width: "100%" }} />
            </div>
            <div style={{ marginBottom: "var(--space-md)" }}>
              <label style={{ fontWeight: 600, fontSize: "var(--text-sm)", display: "block", marginBottom: 6 }}>邮箱</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your@email.com" required style={{ width: "100%" }} />
            </div>
            <div style={{ marginBottom: "var(--space-lg)" }}>
              <label style={{ fontWeight: 600, fontSize: "var(--text-sm)", display: "block", marginBottom: 6 }}>密码</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="至少 6 位" required minLength={6} style={{ width: "100%" }} />
            </div>
            <button type="submit" disabled={loading} style={{ width: "100%", padding: "10px 16px", borderRadius: "var(--radius-sm)", background: "var(--accent)", color: "#fff", fontWeight: 600, border: "none", fontSize: "var(--text-base)", cursor: "pointer", opacity: loading ? 0.6 : 1 }}>
              {loading ? "注册中..." : "注册"}
            </button>
          </form>
          <div style={{ textAlign: "center", marginTop: "var(--space-md)" }}>
            <Link href="/login" style={{ color: "var(--accent)", fontSize: "var(--text-sm)", fontWeight: 500 }}>已有账户？去登录</Link>
          </div>
        </div>
      </div>
    </>
  );
}
