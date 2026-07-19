import type { AppProps } from "next/app";
import { useRouter } from "next/router";
import { useEffect, useState, createContext, useContext } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import "@/styles/globals.css";

// ── Auth Context ──
interface User {
  id: number;
  email: string;
  username: string;
  avatar_initial: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthState>({
  user: null,
  token: null,
  loading: true,
  login: () => {},
  logout: () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

// ── App ──
export default function MyApp({ Component, pageProps }: AppProps) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // 初始化：从 localStorage 恢复 session
  useEffect(() => {
    const savedToken = localStorage.getItem("token");
    const savedUser = localStorage.getItem("user");
    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
      }
    }
    setLoading(false);
  }, []);

  // 路由守卫
  const authPages = ["/login", "/register"];
  const isAuthPage = authPages.includes(router.pathname);

  useEffect(() => {
    if (loading) return;
    if (!token && !isAuthPage) {
      router.push("/login");
    }
    if (token && isAuthPage) {
      router.push("/");
    }
  }, [token, isAuthPage, loading, router]);

  const login = (newToken: string, newUser: User) => {
    localStorage.setItem("token", newToken);
    localStorage.setItem("user", JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
    router.push("/login");
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "var(--font-body)", color: "var(--muted)" }}>
        加载中...
      </div>
    );
  }

  // 登录页不需要 layout
  if (isAuthPage) {
    return (
      <AuthContext.Provider value={{ user, token, loading, login, logout }}>
        <Component {...pageProps} />
      </AuthContext.Provider>
    );
  }

  // 其他页面包裹 DashboardLayout
  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      <DashboardLayout>
        <Component {...pageProps} />
      </DashboardLayout>
    </AuthContext.Provider>
  );
}
