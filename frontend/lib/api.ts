/**
 * MeetMind API 客户端封装。
 *
 * 所有 API 调用通过此模块发起，自动注入 JWT token，
 * 401 时清除本地 session 并跳转登录页。
 */

export const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

async function request<T = unknown>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const headers: Record<string, string> = {};

  // FormData 不设 Content-Type，让浏览器自动带 boundary
  if (!(options?.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: { ...headers, ...((options?.headers as Record<string, string>) || {}) },
  });

  if (res.status === 401) {
    if (typeof window !== "undefined") {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    throw new ApiError("Unauthorized", 401);
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new ApiError(body.detail || "Request failed", res.status);
  }

  // 204 No Content — 直接返回
  if (res.status === 204) return null as unknown as T;

  // 导出类请求返回 blob
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return res.json();
  }
  return res as unknown as T;
}

// ── Auth ──
export const authApi = {
  register: (data: { email: string; username: string; password: string }) =>
    request("/auth/register", { method: "POST", body: JSON.stringify(data) }),
  login: (data: { email: string; password: string }) =>
    request("/auth/login", { method: "POST", body: JSON.stringify(data) }),
  me: () => request("/auth/me"),
  updateMe: (data: { username?: string; email?: string }) =>
    request("/auth/me", { method: "PATCH", body: JSON.stringify(data) }),
};

// ── Meetings ──
export const meetingsApi = {
  list: (params?: Record<string, string>) =>
    request(`/meetings?${new URLSearchParams(params || {}).toString()}`),
  get: (id: number) => request(`/meetings/${id}`),
  update: (id: number, data: unknown) =>
    request(`/meetings/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  delete: (id: number) => request(`/meetings/${id}`, { method: "DELETE" }),
};

// ── Upload & Process ──
export const processApi = {
  upload: (formData: FormData) =>
    request("/upload", { method: "POST", body: formData }),
  transcribe: (meetingId: number) =>
    request(`/transcribe/${meetingId}`, { method: "POST" }),
  summarize: (meetingId: number) =>
    request(`/summarize/${meetingId}`, { method: "POST" }),
};

// ── Action Items ──
export const actionItemsApi = {
  list: (meetingId: number) => request(`/meetings/${meetingId}/action-items`),
  patch: (itemId: number, data: unknown) =>
    request(`/action-items/${itemId}`, { method: "PATCH", body: JSON.stringify(data) }),
};

// ── Issues ──
export const issuesApi = {
  list: (meetingId: number) => request(`/meetings/${meetingId}/issues`),
  patch: (issueId: number, data: unknown) =>
    request(`/issues/${issueId}`, { method: "PATCH", body: JSON.stringify(data) }),
};

// ── Settings ──
export const settingsApi = {
  get: () => request("/settings"),
  update: (data: unknown) =>
    request("/settings", { method: "PUT", body: JSON.stringify(data) }),
};

// ── Conversations ──
export const conversationsApi = {
  list: () => request("/conversations"),
  create: (title: string) =>
    request("/conversations", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
  getMessages: (id: number) => request(`/conversations/${id}`),
  chat: (id: number, message: string, enableSearch: boolean = false) =>
    request(`/conversations/${id}/chat`, {
      method: "POST",
      body: JSON.stringify({ message, enable_search: enableSearch }),
    }),
  delete: (id: number) => request(`/conversations/${id}`, { method: "DELETE" }),
  exportURL: (id: number, fmt: "md" | "json") =>
    `${BASE_URL}/conversations/${id}/export?format=${fmt}`,
};

// ── Knowledge Base ──
export const knowledgeApi = {
  upload: (file: File, title: string) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("title", title);
    return request("/knowledge/upload", {
      method: "POST",
      body: fd,
      headers: {}, // let browser set Content-Type
    });
  },
  list: () => request("/knowledge/list"),
  search: (q: string, topK: number = 5) => request(`/knowledge/search?q=${encodeURIComponent(q)}&top_k=${topK}`),
  delete: (title: string) => request(`/knowledge/${encodeURIComponent(title)}`, { method: "DELETE" }),
};

// ── Export ──
export function getExportURL(
  format: "md" | "docx" | "pdf",
  meetingId: number
): string {
  return `${BASE_URL}/export/${format}/${meetingId}`;
}
