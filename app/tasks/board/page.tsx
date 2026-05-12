"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

interface Tag { id: string; name: string; color: string | null; }
interface Dept { id: string; name: string; }
interface Category { id: string; name: string; }
interface Task {
  id: string; title: string; status: string; priority: string;
  dueDate: string | null; dept: Dept | null; category: Category | null;
  tags: { tag: Tag }[];
}

const columns = [
  { key: "todo", label: "待办", color: "bg-gray-100", dot: "bg-gray-400" },
  { key: "in_progress", label: "进行中", color: "bg-blue-50", dot: "bg-blue-500" },
  { key: "done", label: "已完成", color: "bg-green-50", dot: "bg-green-500" },
  { key: "archived", label: "已归档", color: "bg-gray-50", dot: "bg-gray-300" },
];

const priorityColor: Record<string, string> = {
  urgent: "bg-red-100 text-red-700", high: "bg-orange-100 text-orange-700",
  medium: "bg-blue-100 text-blue-700", low: "bg-gray-100 text-gray-600",
};
const priorityLabel: Record<string, string> = { urgent: "紧急", high: "高", medium: "中", low: "低" };

export default function BoardPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const [showCreateCol, setShowCreateCol] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] = useState("medium");
  const [creating, setCreating] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/tasks?pageSize=500&sortBy=priority&sortOrder=asc");
      const data = await res.json();
      setTasks(data.tasks || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  // 在看板列中创建任务
  async function createTask(colKey: string) {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          priority: newPriority,
          status: colKey,
        }),
      });
      if (!res.ok) throw new Error("创建失败");
      setNewTitle("");
      setShowCreateCol(null);
      loadTasks();
    } catch (error) {
      console.error("看板创建任务失败:", error);
      alert("创建任务失败，请重试");
    } finally {
      setCreating(false);
    }
  }

  async function moveTask(taskId: string, newStatus: string) {
    setTasks((prev) => prev.map((t) => t.id === taskId ? { ...t, status: newStatus } : t));
    try {
      await fetch(`/api/tasks/${taskId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
    } catch {
      loadTasks();
    }
  }

  function handleDragStart(e: React.DragEvent<HTMLDivElement>, taskId: string) {
    e.dataTransfer.setData("text/plain", taskId);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>, status: string) {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/plain");
    if (taskId) moveTask(taskId, status);
    setDragOverCol(null);
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-gray-400 text-sm">加载中...</div>;
  }

  return (
    <div>
      <h1 className="text-lg font-semibold text-gray-900 mb-5">看板视图</h1>
      <div className="grid grid-cols-4 gap-4 h-[calc(100vh-160px)]">
        {columns.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.key);
          return (
            <div
              key={col.key}
              className={`flex flex-col rounded-xl border transition-colors ${
                dragOverCol === col.key ? "border-blue-300 bg-blue-50/50" : "border-gray-200 bg-gray-50/50"
              }`}
              onDragOver={(e) => { e.preventDefault(); setDragOverCol(col.key); }}
              onDragLeave={() => setDragOverCol(null)}
              onDrop={(e) => handleDrop(e, col.key)}
            >
              {/* Column Header */}
              <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-100">
                <div className={`w-2 h-2 rounded-full ${col.dot}`} />
                <span className="text-sm font-medium text-gray-700">{col.label}</span>
                <span className="text-xs text-gray-400 ml-auto">{colTasks.length}</span>
                <button
                  onClick={() => { setShowCreateCol(col.key); setNewTitle(""); setNewPriority("medium"); }}
                  className="text-xs text-blue-600 hover:text-blue-800"
                >
                  + 新建
                </button>
              </div>

              {/* Create Form */}
              {showCreateCol === col.key && (
                <div className="p-2 border-b border-gray-100 bg-blue-50/30">
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="任务标题"
                    className="w-full px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 mb-2"
                    onKeyDown={(e) => e.key === "Enter" && createTask(col.key)}
                  />
                  <div className="flex gap-1.5">
                    <select
                      value={newPriority}
                      onChange={(e) => setNewPriority(e.target.value)}
                      className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded-lg bg-white"
                    >
                      <option value="low">低</option>
                      <option value="medium">中</option>
                      <option value="high">高</option>
                      <option value="urgent">紧急</option>
                    </select>
                    <button
                      onClick={() => createTask(col.key)}
                      disabled={creating || !newTitle.trim()}
                      className="px-2 py-1 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                    >
                      {creating ? "..." : "确定"}
                    </button>
                    <button
                      onClick={() => { setShowCreateCol(null); setNewTitle(""); }}
                      className="px-2 py-1 text-xs text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
                    >
                      取消
                    </button>
                  </div>
                </div>
              )}

              {/* Column Body */}
              <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {colTasks.map((task) => (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, task.id)}
                    onClick={() => router.push(`/tasks/${task.id}`)}
                    className="bg-white rounded-lg p-3 border border-gray-100 cursor-grab active:cursor-grabbing hover:border-gray-300 transition-colors"
                  >
                    <p className="text-sm text-gray-900 mb-1.5 line-clamp-2">{task.title}</p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${priorityColor[task.priority] || priorityColor.medium}`}>
                        {priorityLabel[task.priority] || task.priority}
                      </span>
                      {task.dept && <span className="text-[10px] text-gray-400">{task.dept.name}</span>}
                      {task.dueDate && (
                        <span className={`text-[10px] ml-auto ${
                          new Date(task.dueDate) < new Date() && task.status !== "done" && task.status !== "archived"
                            ? "text-red-600 font-medium" : "text-gray-400"
                        }`}>
                          {task.dueDate.slice(0, 10)}
                        </span>
                      )}
                    </div>
                    {task.tags.length > 0 && (
                      <div className="flex gap-1 mt-1.5">
                        {task.tags.map(({ tag }) => (
                          <span key={tag.id} className="text-[9px] px-1 py-0.5 rounded-full"
                            style={{ backgroundColor: (tag.color || "#6b7280") + "20", color: tag.color || "#6b7280" }}>
                            {tag.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {colTasks.length === 0 && (
                  <div className="text-xs text-gray-300 text-center py-8">无任务</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
