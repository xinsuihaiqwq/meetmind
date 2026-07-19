import { useState, type ReactNode } from "react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div style={{ display: "flex", flex: 1, width: "100%", overflow: "hidden" }}>
      {sidebarOpen && <Sidebar />}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
        <Topbar onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "var(--space-2xl) var(--space-xl)",
          }}
        >
          {children}
        </div>
      </main>
    </div>
  );
}
