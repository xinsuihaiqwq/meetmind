import { useRouter } from "next/router";
import { useAuth } from "@/pages/_app";

const NAV_ITEMS = [
  {
    label: "仪表盘",
    screen: "dashboard",
    href: "/",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <rect x="3" y="3" width="8" height="8" rx="1.5" />
        <rect x="13" y="3" width="8" height="8" rx="1.5" />
        <rect x="3" y="13" width="8" height="8" rx="1.5" />
        <rect x="13" y="13" width="8" height="8" rx="1.5" />
      </svg>
    ),
  },
  {
    label: "新建会议",
    screen: "new-meeting",
    href: "/new",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="16" />
        <line x1="8" y1="12" x2="16" y2="12" />
      </svg>
    ),
  },
  {
    label: "会议库",
    screen: "library",
    href: "/library",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="3" y1="11" x2="21" y2="11" />
      </svg>
    ),
  },
  {
    label: "AI Insights",
    screen: "insights",
    href: "/insights",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" />
      </svg>
    ),
  },
  {
    label: "AI 智能体",
    screen: "chat",
    href: "/chat",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
      </svg>
    ),
  },
  {
    label: "设置",
    screen: "settings",
    href: "/settings",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
      </svg>
    ),
  },
];

export default function Sidebar() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const isActive = (href: string) => {
    if (href === "/") return router.pathname === "/";
    return router.pathname.startsWith(href);
  };

  return (
    <aside
      style={{
        width: "var(--sidebar-w)",
        height: "100%",
        background: "var(--surface)",
        borderRight: "1px solid var(--border)",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        position: "relative",
        zIndex: 100,
        padding: "var(--space-lg) 0",
      }}
    >
      {/* Brand */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-sm)",
          padding: "0 var(--space-lg) var(--space-xl)",
          fontFamily: "var(--font-display)",
          fontSize: "var(--text-lg)",
          fontWeight: 700,
          letterSpacing: "-0.01em",
          color: "var(--fg)",
        }}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ width: 28, height: 28, color: "var(--accent)" }}
        >
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <line x1="8" y1="9" x2="16" y2="9" />
          <line x1="8" y1="13" x2="13" y2="13" />
          <line x1="8" y1="17" x2="11" y2="17" />
        </svg>
        <span>MeetMind</span>
      </div>

      {/* Nav */}
      <nav
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-xs)",
          padding: "0 var(--space-sm)",
        }}
      >
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <a
              key={item.screen}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                router.push(item.href);
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "var(--space-sm)",
                padding: "10px 12px",
                borderRadius: "var(--radius-sm)",
                color: active ? "var(--accent)" : "var(--muted)",
                fontSize: "var(--text-base)",
                fontWeight: active ? 600 : 500,
                letterSpacing: "-0.005em",
                background: active ? "var(--accent-lt)" : "transparent",
                textDecoration: "none",
                transition: "all var(--transition)",
              }}
            >
              <span style={{ width: 20, height: 20, opacity: active ? 1 : 0.7 }}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </a>
          );
        })}
      </nav>

      {/* Footer */}
      <div
        style={{
          padding: "var(--space-lg)",
          borderTop: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          gap: "var(--space-sm)",
        }}
      >
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: "50%",
            background: "oklch(85% 0.04 265)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "var(--text-sm)",
            fontWeight: 600,
            color: "var(--accent)",
          }}
        >
          {user?.avatar_initial || "?"}
        </div>
        <div style={{ fontSize: "var(--text-sm)", lineHeight: 1.3 }}>
          <span style={{ fontWeight: 600, color: "var(--fg)", display: "block" }}>
            {user?.username || "用户"}
          </span>
          <button
            onClick={logout}
            style={{
              color: "var(--muted)",
              fontSize: "var(--text-xs)",
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 0,
            }}
          >
            退出登录
          </button>
        </div>
      </div>
    </aside>
  );
}
