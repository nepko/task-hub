"use client";

import { useEffect, useState } from "react";
import { BarChart3, TrendingUp, Clock, CheckCircle2 } from "lucide-react";
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LineChart, Line, ResponsiveContainer,
} from "recharts";

interface Task {
  id: string; title: string; status: string; priority: string;
  dueDate: string | null; deptId: string | null; categoryId: string | null;
  dept: { name: string } | null; category: { name: string } | null;
  createdAt: string;
}

interface ConfigItem { id: string; name: string; }

export default function StatsPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [depts, setDepts] = useState<ConfigItem[]>([]);
  const [categories, setCategories] = useState<ConfigItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/tasks?pageSize=500&sortBy=createdAt&sortOrder=desc").then((r) => r.json()),
      fetch("/api/config").then((r) => r.json()),
    ]).then(([taskData, configData]) => {
      setTasks(taskData.tasks || []);
      setDepts(configData.depts || []);
      setCategories(configData.categories || []);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="flex items-center justify-center h-64 text-gray-400 text-sm">加载中...</div>;

  // 统计
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "done").length;
  const inProgress = tasks.filter((t) => t.status === "in_progress").length;
  const todo = tasks.filter((t) => t.status === "todo").length;
  const overdue = tasks.filter((t) => {
    if (!t.dueDate || t.status === "done" || t.status === "archived") return false;
    return t.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10);
  }).length;
  const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

  // 按部门统计
  const deptStats = depts.map((d) => ({
    name: d.name,
    total: tasks.filter((t) => t.deptId === d.id).length,
    done: tasks.filter((t) => t.deptId === d.id && t.status === "done").length,
    inProgress: tasks.filter((t) => t.deptId === d.id && t.status === "in_progress").length,
  })).filter((s) => s.total > 0);

  // 按类型统计
  const catStats = categories.map((c) => ({
    name: c.name,
    total: tasks.filter((t) => t.categoryId === c.id).length,
    done: tasks.filter((t) => t.categoryId === c.id && t.status === "done").length,
  })).filter((s) => s.total > 0);

  // 按优先级统计
  const priorityStats = [
    { label: "紧急", key: "urgent", color: "bg-red-500", count: tasks.filter((t) => t.priority === "urgent").length },
    { label: "高", key: "high", color: "bg-orange-400", count: tasks.filter((t) => t.priority === "high").length },
    { label: "中", key: "medium", color: "bg-blue-400", count: tasks.filter((t) => t.priority === "medium").length },
    { label: "低", key: "low", color: "bg-gray-300", count: tasks.filter((t) => t.priority === "low").length },
  ];

  // 按周统计（最近4周）
  const now = new Date();
  const weekStats: { label: string; created: number; completed: number }[] = [];
  for (let w = 3; w >= 0; w--) {
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - w * 7 - now.getDay() + 1);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    const startStr = weekStart.toISOString().slice(0, 10);
    const endStr = weekEnd.toISOString().slice(0, 10);
    weekStats.push({
      label: `${weekStart.getMonth() + 1}/${weekStart.getDate()}`,
      created: tasks.filter((t) => t.createdAt.slice(0, 10) >= startStr && t.createdAt.slice(0, 10) <= endStr).length,
      completed: tasks.filter((t) => t.status === "done" && t.createdAt.slice(0, 10) >= startStr && t.createdAt.slice(0, 10) <= endStr).length,
    });
  }

  return (
    <div>
      <h1 className="text-lg font-semibold text-gray-900 mb-5">数据统计</h1>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mb-6">
        <div className="bg-white rounded-xl p-4 border border-gray-200">
          <div className="flex items-center gap-2 mb-1.5">
            <BarChart3 className="w-4 h-4 text-gray-400" />
            <span className="text-xs text-gray-500">总任务</span>
          </div>
          <p className="text-2xl font-semibold text-gray-900">{total}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200">
          <div className="flex items-center gap-2 mb-1.5">
            <TrendingUp className="w-4 h-4 text-blue-500" />
            <span className="text-xs text-gray-500">进行中</span>
          </div>
          <p className="text-2xl font-semibold text-blue-600">{inProgress}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200">
          <div className="flex items-center gap-2 mb-1.5">
            <CheckCircle2 className="w-4 h-4 text-green-500" />
            <span className="text-xs text-gray-500">已完成</span>
          </div>
          <p className="text-2xl font-semibold text-green-600">{done}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200">
          <div className="flex items-center gap-2 mb-1.5">
            <Clock className="w-4 h-4 text-red-500" />
            <span className="text-xs text-gray-500">逾期</span>
          </div>
          <p className="text-2xl font-semibold text-red-600">{overdue}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200">
          <div className="flex items-center gap-2 mb-1.5">
            <BarChart3 className="w-4 h-4 text-purple-500" />
            <span className="text-xs text-gray-500">完成率</span>
          </div>
          <p className="text-2xl font-semibold text-purple-600">{completionRate}%</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200">
          <div className="flex items-center gap-2 mb-1.5">
            <BarChart3 className="w-4 h-4 text-gray-400" />
            <span className="text-xs text-gray-500">待办</span>
          </div>
          <p className="text-2xl font-semibold text-gray-600">{todo}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 按部门 - 柱状图 */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <h3 className="text-sm font-medium text-gray-700 mb-3">按来源部门</h3>
          {deptStats.length === 0 ? (
            <p className="text-sm text-gray-400">暂无数据</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptStats}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="total" fill="#3b82f6" name="总任务" />
                  <Bar dataKey="done" fill="#22c55e" name="已完成" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 按类型 - 柱状图 */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <h3 className="text-sm font-medium text-gray-700 mb-3">按任务类型</h3>
          {catStats.length === 0 ? (
            <p className="text-sm text-gray-400">暂无数据</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={catStats}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="total" fill="#3b82f6" name="总任务" />
                  <Bar dataKey="done" fill="#22c55e" name="已完成" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 按优先级 - 柱状图 */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <h3 className="text-sm font-medium text-gray-700 mb-3">按优先级分布</h3>
          {priorityStats.some((s) => s.count > 0) ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityStats}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="任务数">
                    {priorityStats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-gray-400">暂无数据</p>
          )}
        </div>

        {/* 状态分布 - 饼图 */}
        <div className="bg-white rounded-xl p-4 border border-gray-200">
          <h3 className="text-sm font-medium text-gray-700 mb-3">状态分布</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={[
                    { name: "待办", value: todo, color: "#9ca3af" },
                    { name: "进行中", value: inProgress, color: "#3b82f6" },
                    { name: "已完成", value: done, color: "#22c55e" },
                  ]}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                >
                  {[ "#9ca3af", "#3b82f6", "#22c55e"].map((color, index) => (
                    <Cell key={`cell-${index}`} fill={color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 周趋势 - 折线图 */}
      <div className="mt-5">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <h3 className="text-sm font-medium text-gray-700 mb-3">最近4周趋势</h3>
          {weekStats.some((w) => w.created > 0 || w.completed > 0) ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weekStats}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="created" stroke="#3b82f6" name="创建" strokeWidth={2} />
                  <Line type="monotone" dataKey="completed" stroke="#22c55e" name="完成" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-gray-400">暂无数据</p>
          )}
        </div>
      </div>
    </div>
  );
}
