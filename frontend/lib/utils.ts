/**
 * 通用工具函数。
 */

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** 合并 class 名，支持 Tailwind 冲突去重。 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** 格式化日期：YYYY-MM-DD */
export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toISOString().split("T")[0];
}

/** 格式化日期为中文：2025年7月4日 */
export function formatDateCN(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 提取中文字符首字母（用于头像） */
export function getInitial(name: string): string {
  return name.charAt(0).toUpperCase();
}

/** 优先级颜色映射 */
export const PRIORITY_COLORS: Record<string, string> = {
  high: "var(--danger)",
  medium: "var(--warning)",
  low: "var(--muted)",
};
