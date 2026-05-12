"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  ListTodo,
  ArrowRight,
} from "lucide-react";

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate: string | null;
  dept?: { name: string } | null;
  category?: { name: string } | null;
  createdAt: string;
}

interface Stats {
  total: number;
  todo: number;
  inProgress: number;
  done: number;
  overdue: number;
  todayDue: number;
  weekDue: number;
}

export default function DashboardPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<Stats>({
    total: 0, todo: 0, inProgress: 0, done: 0, overdue: 0, todayDue: 0, weekDue: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    try {
      const res = await fetch("/api/tasks?pageSize=200&sortBy=createdAt&sortOrder=desc");
      const data = await res.json();
      const allTasks: Task[] = data.tasks || [];
      setTasks(allTasks.slice(0, 8));

      const now = new Date();
      const todayStr = now.toISOString().slice(0, 10);
      const weekEnd = new Date(now);
      weekEnd.setDate(weekEnd.getDate() + 7);
      const weekStr = weekEnd.toISOString().slice(0, 10);

      const overdue = allTasks.filter(
        (t) => t.dueDate && t.dueDate.slice(0, 10) < todayStr && t.status !== "done" && t.status !== "archived"
      ).length;
      const todayDue = allTasks.filter(
        (t) => t.dueDate && t.dueDate.slice(0, 10) === todayStr && t.status !== "done"
      ).length;
      const weekDue = allTasks.filter(
        (t) => t.dueDate && t.dueDate.slice(0, 10) <= weekStr && t.status !== "done" && t.status !== "archived"
      ).length;

      setStats({
        total: allTasks.length,
        todo: allTasks.filter((t) => t.status === "todo").length,
        inProgress: allTasks.filter((t) => t.status === "in_progress").length,
        done: allTasks.filter((t) => t.status === "done").length,
        overdue,
        todayDue,
        weekDue,
      });
    } finally {
      setLoading(false);
    }
  }

  const statCards = [
    { label: "逾期任务", value: stats.overdue, icon: AlertTriangle, color: "text-red-600", bg: "bg-red-50", urgent: true },
    { label: "今日到期", value: stats.todayDue, icon: Clock, color: "text-amber-600", bg: "bg-amber-50", urgent: true },
    { label: "本周到期", value: stats.weekDue, icon: Clock, color: "text-orange-600", bg: "bg-orange-50" },
    { label: "进行中", value: stats.inProgress, icon: ListTodo, color: "text-blue-600", bg: "bg-blue-50" },
    { label: "已完成", value: stats.done, icon: CheckCircle2, color: "text-green-600", bg: "bg-green-50" },
    { label: "全部任务", value: stats.total, icon: ListTodo, color: "text-gray-600", bg: "bg-gray-50" },
  ];

  const priorityColor: Record<string, string> = {
    urgent: "bg-red-100 text-red-700",
    high: "bg-orange-100 text-orange-700",
    medium: "bg-blue-100 text-blue-700",
    low: "bg-gray-100 text-gray-600",
  };

  const statusLabel: Record<string, string> = {
    todo: "待办",
    in_progress: "进行中",
    done: "已完成",
    archived: "已归档",
  };

  const priorityLabel: Record<string, string> = {
    urgent: "紧急",
    high: "高",
    medium: "中",
    low: "低",
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-400 text-sm">加载中...</div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-lg font-semibold text-[var(--foreground)] mb-5">仪表板</h1>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`rounded-xl p-3.5 ${card.bg} border ${
                card.urgent && card.value > 0
                  ? "border-red-200"
                  : "border-transparent"
              }`}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <Icon className={`w-4 h-4 ${card.color}`} />
                <span className="text-xs text-gray-500">{card.label}</span>
              </div>
              <p className={`text-xl font-semibold ${card.color}`}>
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Recent Tasks */}
      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
          <h2 className="text-sm font-medium text-[var(--foreground)]">最近任务</h2>
          <Link
            href="/tasks"
            className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
          >
            查看全部 <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
        {tasks.length === 0 ? (
          <div className="px-4 py-10 text-center text-[var(--muted-foreground)] text-sm">
            暂无任务，去创建第一个吧
          </div>
        ) : (
          <div className="divide-y divide-[var(--muted)]">
            {tasks.map((task) => (
              <Link
                key={task.id}
                href={`/tasks/${task.id}`}
                className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--muted)] transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-900 truncate">{task.title}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    {task.dept && (
                      <span className="text-[11px] text-gray-400">
                        {task.dept.name}
                      </span>
                    )}
                    {task.category && (
                      <span className="text-[11px] text-gray-400">
                        {task.category.name}
                      </span>
                    )}
                    {task.dueDate && (
                      <span className="text-[11px] text-gray-400">
                        {task.dueDate.slice(0, 10)}
                      </span>
                    )}
                  </div>
                </div>
                <span className={`text-[11px] px-2 py-0.5 rounded-full ${priorityColor[task.priority] || priorityColor.medium}`}>
                  {priorityLabel[task.priority] || task.priority}
                </span>
                <span className="text-[11px] text-gray-400 w-12 text-right">
                  {statusLabel[task.status] || task.status}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
