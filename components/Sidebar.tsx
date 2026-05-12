"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ListTodo,
  Columns3,
  FolderOpen,
  Settings,
  Zap,
  Calendar as CalendarIcon,
  BarChart3,
  Sun,
  Moon,
} from "lucide-react";
import NotificationBell from "./NotificationBell";
import { useTheme } from "./ThemeProvider";

const navItems = [
  { href: "/", label: "仪表板", icon: LayoutDashboard },
  { href: "/tasks", label: "任务列表", icon: ListTodo },
  { href: "/tasks/board", label: "看板", icon: Columns3 },
  { href: "/calendar", label: "日历", icon: CalendarIcon },
  { href: "/files", label: "文件浏览", icon: FolderOpen },
  { href: "/stats", label: "数据统计", icon: BarChart3 },
  { href: "/settings", label: "设置", icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();

  return (
    <aside className="fixed left-0 top-0 h-screen w-56 bg-[var(--card)] border-r border-[var(--border)] flex flex-col z-50">
      {/* Logo */}
      <div className="h-14 flex items-center justify-between px-5 border-b border-[var(--border)]">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="text-sm font-semibold text-[var(--foreground)] tracking-tight">
            TaskHub
          </span>
        </div>
        <NotificationBell />
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-3 px-3 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                isActive
                  ? "bg-blue-50 text-blue-700 font-medium"
                  : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-[var(--border)] flex items-center justify-between">
        <p className="text-[11px] text-[var(--muted-foreground)]">TaskHub v0.3.0</p>
        <button onClick={toggleTheme}
          className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
          title={theme === "dark" ? "切换到浅色模式" : "切换到深色模式"}>
          {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );
}
