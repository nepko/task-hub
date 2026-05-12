"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft, ChevronRight, Calendar as CalendarIcon,
} from "lucide-react";

interface Task {
  id: string; title: string; status: string; priority: string;
  dueDate: string | null; dept: { name: string } | null;
  category: { name: string } | null;
}

type ViewMode = "month" | "week" | "day";

const priorityColor: Record<string, string> = {
  urgent: "bg-red-500", high: "bg-orange-400",
  medium: "bg-blue-400", low: "bg-gray-300",
};

export default function CalendarPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [draggedTask, setDraggedTask] = useState<{ id: string; title: string } | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createDate, setCreateDate] = useState<Date | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] = useState("medium");
  const [creating, setCreating] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/tasks?pageSize=500&sortBy=dueDate&sortOrder=asc");
      const data = await res.json();
      setTasks((data.tasks || []).filter((t: Task) => t.dueDate));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  // Drag and Drop handlers
  function handleDragStart(e: React.DragEvent<HTMLDivElement>, task: Task) {
    setDraggedTask({ id: task.id, title: task.title });
    e.dataTransfer.setData("text/plain", task.id);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e: React.DragEvent<HTMLDivElement>, dateStr: string) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverDate(dateStr);
  }

  function handleDragLeave() {
    setDragOverDate(null);
  }

  async function handleDrop(e: React.DragEvent<HTMLDivElement>, date: Date) {
    e.preventDefault();
    setDragOverDate(null);
    
    if (!draggedTask) return;
    
    const newDateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    
    // Optimistic update
    setTasks(prev => prev.map(t => 
      t.id === draggedTask.id ? { ...t, dueDate: newDateStr } : t
    ));
    
    setDraggedTask(null);
    
    try {
      const res = await fetch(`/api/tasks/${draggedTask.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dueDate: newDateStr }),
      });
      
      if (!res.ok) {
        throw new Error("更新失败");
      }
    } catch (error) {
      console.error("拖拽更新失败:", error);
      alert("更新任务日期失败，请重试");
      loadTasks(); // Reload to revert
    }
  }

  function handleDragEnd() {
    setDraggedTask(null);
    setDragOverDate(null);
  }

  function getTasksForDate(date: Date): Task[] {
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return tasks.filter((t) => t.dueDate?.slice(0, 10) === dateStr);
  }

  function navigateMonth(offset: number) {
    setCurrentDate((prev) => {
      const next = new Date(prev);
      next.setMonth(next.getMonth() + offset);
      return next;
    });
  }

  function navigateWeek(offset: number) {
    setCurrentDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + offset * 7);
      return next;
    });
  }

  function navigateDay(offset: number) {
    setCurrentDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + offset);
      return next;
    });
  }

  function navigate(offset: number) {
    if (viewMode === "month") navigateMonth(offset);
    else if (viewMode === "week") navigateWeek(offset);
    else navigateDay(offset);
  }

  function goToToday() {
    setCurrentDate(new Date());
    setSelectedDate(new Date());
  }

  // Month view calendar grid
  function getMonthDays(): (Date | null)[] {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = firstDay.getDay(); // 0=Sunday

    const days: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) days.push(null);
    for (let d = 1; d <= lastDay.getDate(); d++) {
      days.push(new Date(year, month, d));
    }
    return days;
  }

  // Week view days
  function getWeekDays(): Date[] {
    const start = new Date(currentDate);
    start.setDate(start.getDate() - start.getDay() + 1); // Monday
    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      days.push(d);
    }
    return days;
  }

  function isToday(date: Date): boolean {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  }

  function isOverdue(date: Date): boolean {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date < today;
  }

  // 从日历创建任务
  async function createTask() {
    if (!newTitle.trim() || !createDate) return;
    setCreating(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          priority: newPriority,
          dueDate: `${createDate.getFullYear()}-${String(createDate.getMonth() + 1).padStart(2, "0")}-${String(createDate.getDate()).padStart(2, "0")}`,
          status: "todo",
        }),
      });
      if (!res.ok) throw new Error("创建失败");
      setNewTitle("");
      setShowCreate(false);
      setCreateDate(null);
      loadTasks();
    } catch (error) {
      console.error("创建任务失败:", error);
      alert("创建任务失败，请重试");
    } finally {
      setCreating(false);
    }
  }

  const statusLabel: Record<string, string> = {
    todo: "待办", in_progress: "进行中", done: "已完成", archived: "已归档",
  };

  const headerText = viewMode === "month"
    ? `${currentDate.getFullYear()} 年 ${currentDate.getMonth() + 1} 月`
    : viewMode === "week"
      ? (() => {
          const wd = getWeekDays();
          return `${wd[0].getMonth() + 1}月${wd[0].getDate()}日 - ${wd[6].getMonth() + 1}月${wd[6].getDate()}日`;
        })()
      : `${currentDate.getFullYear()} 年 ${currentDate.getMonth() + 1} 月 ${currentDate.getDate()} 日`;

  if (loading) return <div className="flex items-center justify-center h-64 text-gray-400 text-sm">加载中...</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-lg font-semibold text-gray-900">日历</h1>
        <div className="flex items-center gap-2">
          <button onClick={goToToday} className="px-3 py-1.5 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">今天</button>
          <div className="flex bg-gray-100 rounded-lg p-0.5">
            {(["month", "week", "day"] as ViewMode[]).map((m) => (
              <button key={m} onClick={() => setViewMode(m)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                  viewMode === m ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
                }`}>
                {m === "month" ? "月" : m === "week" ? "周" : "日"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mb-4">
        <button onClick={() => navigate(-1)} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h2 className="text-sm font-medium text-gray-700">{headerText}</h2>
        <button onClick={() => navigate(1)} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Month View */}
      {viewMode === "month" && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-gray-100">
            {["一", "二", "三", "四", "五", "六", "日"].map((d) => (
              <div key={d} className="px-2 py-2 text-xs text-center text-gray-500 font-medium">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {getMonthDays().map((date, i) => {
              if (!date) return <div key={i} className="h-24 border-r border-b border-gray-50" />;
              
              const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
              const dayTasks = getTasksForDate(date);
              const today = isToday(date);
              const overdue = isOverdue(date) && dayTasks.some((t) => t.status !== "done" && t.status !== "archived");
              
              return (
                <div
                  key={i}
                  className={`h-24 border-r border-b border-gray-50 p-1.5 cursor-pointer hover:bg-gray-50 transition-colors ${
                    selectedDate?.toDateString() === date.toDateString() ? "bg-blue-50/50" : ""
                  } ${dragOverDate === dateStr ? "bg-blue-100" : ""}`}
                  onClick={() => { setSelectedDate(date); setCurrentDate(date); setViewMode("day"); }}
                  onDragOver={(e) => handleDragOver(e, dateStr)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => { handleDrop(e, date); }}
                >
                  <div className={`text-xs font-medium mb-1 ${
                    today ? "bg-blue-600 text-white w-6 h-6 rounded-full flex items-center justify-center" :
                    overdue ? "text-red-600" : "text-gray-700"
                  }`}>{date.getDate()}</div>
                  <div className="space-y-0.5">
                    {dayTasks.slice(0, 3).map((t) => (
                      <div 
                        key={t.id} 
                        draggable
                        onDragStart={(e) => { e.stopPropagation(); handleDragStart(e, t); }}
                        onDragEnd={handleDragEnd}
                        className="flex items-center gap-1 p-0.5 rounded hover:bg-blue-50 cursor-grab active:cursor-grabbing"
                      >
                        <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${priorityColor[t.priority] || priorityColor.medium}`} />
                        <span className="text-[10px] text-gray-600 truncate">{t.title}</span>
                      </div>
                    ))}
                    {dayTasks.length > 3 && <span className="text-[9px] text-gray-400">+{dayTasks.length - 3}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Week View */}
      {viewMode === "week" && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="grid grid-cols-7">
            {getWeekDays().map((date, i) => {
              const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
              const dayTasks = getTasksForDate(date);
              const today = isToday(date);
              const weekday = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"][i];
              
              return (
                <div 
                  key={i} 
                  className={`border-r border-b border-gray-50 min-h-[400px] ${
                    today ? "bg-blue-50/30" : ""
                  } ${dragOverDate === dateStr ? "bg-blue-100" : ""}`}
                  onDragOver={(e) => handleDragOver(e, dateStr)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => { handleDrop(e, date); }}
                >
                  <div className={`px-3 py-2 border-b border-gray-100 ${
                    today ? "bg-blue-50" : "bg-gray-50"
                  }`}>
                    <div className="text-[10px] text-gray-500">{weekday}</div>
                    <div className={`text-sm font-medium ${today ? "text-blue-600" : "text-gray-700"}`}>
                      {date.getDate()}
                    </div>
                  </div>
                  <div className="p-2 space-y-1.5">
                    {dayTasks.map((t) => (
                      <div 
                        key={t.id}
                        draggable
                        onDragStart={(e) => { e.stopPropagation(); handleDragStart(e, t); }}
                        onDragEnd={handleDragEnd}
                        onClick={() => router.push(`/tasks/${t.id}`)}
                        className="p-1.5 rounded text-xs bg-white border border-gray-100 hover:border-gray-300 cursor-grab active:cursor-grabbing"
                      >
                        <div className="flex items-center gap-1 mb-0.5">
                          <div className={`w-2 h-2 rounded-full ${priorityColor[t.priority] || priorityColor.medium}`} />
                          <span className="font-medium text-gray-800 truncate">{t.title}</span>
                        </div>
                        {t.dept && <span className="text-[10px] text-gray-400">{t.dept.name}</span>}
                      </div>
                    ))}
                    {dayTasks.length === 0 && <div className="text-[10px] text-gray-300 text-center py-4">-</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Day View */}
      {viewMode === "day" && (
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="text-sm text-gray-500">
              {currentDate.toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric", weekday: "long" })}
            </div>
            <button
              onClick={() => { setShowCreate(true); setCreateDate(currentDate); setNewTitle(""); }}
              className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              新建任务
            </button>
          </div>
          {showCreate && (
            <div className="mb-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="任务标题"
                  className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  onKeyDown={(e) => e.key === "Enter" && createTask()}
                />
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                  className="px-2 py-2 text-sm border border-gray-200 rounded-lg bg-white"
                >
                  <option value="low">低优先级</option>
                  <option value="medium">中优先级</option>
                  <option value="high">高优先级</option>
                  <option value="urgent">紧急</option>
                </select>
                <button
                  onClick={createTask}
                  disabled={creating || !newTitle.trim()}
                  className="px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {creating ? "创建中..." : "创建"}
                </button>
                <button
                  onClick={() => { setShowCreate(false); setCreateDate(null); setNewTitle(""); }}
                  className="px-3 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
                >
                  取消
                </button>
              </div>
            </div>
          )}
          {(() => {
            const dayTasks = getTasksForDate(currentDate);
            if (dayTasks.length === 0) {
              return <div className="text-center py-10 text-gray-400 text-sm">当天无到期任务</div>;
            }
            return (
              <div className="space-y-2">
                {dayTasks.map((t) => (
                  <div key={t.id}
                    onClick={() => router.push(`/tasks/${t.id}`)}
                    className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 cursor-pointer border border-gray-100">
                    <div className={`w-3 h-3 rounded-full flex-shrink-0 ${priorityColor[t.priority] || priorityColor.medium}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{t.title}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        {t.dept && <span className="text-xs text-gray-400">{t.dept.name}</span>}
                        {t.category && <span className="text-xs text-gray-400">{t.category.name}</span>}
                        <span className="text-xs text-gray-400">{statusLabel[t.status]}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
