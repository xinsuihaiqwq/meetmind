import { useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import { useAuth } from "./_app";
import { authApi } from "@/lib/api";

export default function Login() {
  const router = useRouter();
  const { user, login } = useAuth();
  const [email, setEmail] = useState("test@example.com");
  const [password, setPassword] = useState("123456");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");

  // 已登录 → 回首页
  if (user) {
    router.push("/");
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const fn = isRegister
        ? () => authApi.register({ email, username: username || email.split("@")[0], password })
        : () => authApi.login({ email, password });
      const res: any = await fn();
      login(res.access_token, res.user);
      router.push("/");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "请求失败";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>MeetMind — 登录</title>
      </Head>
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        flex: 1, width: "100%", background: "var(--bg)",
      }}>
        <div style={{
          background: "var(--surface)", border: "1px solid var(--border)",
          borderRadius: "var(--radius-lg)", padding: "var(--space-2xl)",
          width: "100%", maxWidth: 400,
        }}>
          <div style={{ textAlign: "center", marginBottom: "var(--space-xl)" }}>
            <h1 style={{
              fontFamily: "var(--font-display)", fontSize: "var(--text-xl)",
              fontWeight: 700, letterSpacing: "-0.015em",
            }}>
              MeetMind
            </h1>
            <p style={{ color: "var(--muted)", marginTop: "var(--space-xs)", fontSize: "var(--text-sm)" }}>
              {isRegister ? "创建新账户" : "登录你的账户"}
            </p>
          </div>

          {error && (
            <div style={{
              padding: "var(--space-sm) var(--space-md)",
              background: "var(--danger-bg)", color: "var(--danger)",
              borderRadius: "var(--radius-sm)", marginBottom: "var(--space-md)",
              fontSize: "var(--text-sm)",
            }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {isRegister && (
              <div style={{ marginBottom: "var(--space-md)" }}>
                <label style={{ fontWeight: 600, fontSize: "var(--text-sm)", display: "block", marginBottom: 6 }}>
                  用户名
                </label>
                <input
                  type="text" value={username} onChange={e => setUsername(e.target.value)}
                  placeholder="输入用户名" style={{ width: "100%" }}
                />
              </div>
            )}
            <div style={{ marginBottom: "var(--space-md)" }}>
              <label style={{ fontWeight: 600, fontSize: "var(--text-sm)", display: "block", marginBottom: 6 }}>
                邮箱
              </label>
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="your@email.com" required style={{ width: "100%" }}
              />
            </div>
            <div style={{ marginBottom: "var(--space-lg)" }}>
              <label style={{ fontWeight: 600, fontSize: "var(--text-sm)", display: "block", marginBottom: 6 }}>
                密码
              </label>
              <input
                type="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder="输入密码" required minLength={6}
                style={{ width: "100%" }}
              />
            </div>
            <button
              type="submit" disabled={loading}
              style={{
                width: "100%", padding: "10px 16px", borderRadius: "var(--radius-sm)",
                background: "var(--accent)", color: "#fff", fontWeight: 600,
                border: "none", fontSize: "var(--text-base)", cursor: "pointer",
                opacity: loading ? 0.6 : 1,
              }}
            >
              {loading ? "处理中..." : isRegister ? "注册" : "登录"}
            </button>
          </form>

          <div style={{ textAlign: "center", marginTop: "var(--space-md)" }}>
            <button
              onClick={() => { setIsRegister(!isRegister); setError(""); }}
              style={{
                color: "var(--accent)", fontSize: "var(--text-sm)", fontWeight: 500,
                background: "none", border: "none", cursor: "pointer",
              }}
            >
              {isRegister ? "已有账户？去登录" : "没有账户？去注册"}
            </button>
          </div>

          {/* 开发提示 */}
          <div style={{
            marginTop: "var(--space-lg)", padding: "var(--space-sm) var(--space-md)",
            background: "var(--bg)", borderRadius: "var(--radius-sm)",
            fontSize: "var(--text-xs)", color: "var(--muted)",
          }}>
            开发环境 — 预填测试账号
          </div>
        </div>
      </div>
    </>
  );
}
