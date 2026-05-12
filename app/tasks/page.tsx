"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Search, Plus, Filter, ChevronDown, Trash2, Edit3, ArrowUpDown,
  Download, Upload, Copy, FileSpreadsheet, Folder,
} from "lucide-react";

interface TaskTemplate {
  id: string; name: string; description: string | null;
  priority: string; deptId: string | null; categoryId: string | null;
  subtasks: string; tagIds: string;
}

interface Tag { id: string; name: string; color: string | null; }
interface Dept { id: string; name: string; }
interface Category { id: string; name: string; icon: string | null; template: string | null; }
interface TaskFile { id: string; filename: string; size: number; }
interface Subtask { id: string; title: string; completed: boolean; }
interface Task {
  id: string; title: string; description: string | null;
  status: string; priority: string; dueDate: string | null;
  deptId: string | null; categoryId: string | null;
  dept: Dept | null; category: Category | null;
  tags: { tag: Tag }[]; files: TaskFile[]; subtasks: Subtask[];
  createdAt: string;
}

const statusOptions = [
  { value: "", label: "全部状态" },
  { value: "todo", label: "待办" },
  { value: "in_progress", label: "进行中" },
  { value: "done", label: "已完成" },
  { value: "archived", label: "已归档" },
];
const priorityOptions = [
  { value: "", label: "全部优先级" },
  { value: "urgent", label: "紧急" },
  { value: "high", label: "高" },
  { value: "medium", label: "中" },
  { value: "low", label: "低" },
];
const priorityColor: Record<string, string> = {
  urgent: "bg-red-100 text-red-700",
  high: "bg-orange-100 text-orange-700",
  medium: "bg-blue-100 text-blue-700",
  low: "bg-gray-100 text-gray-600",
};
const priorityLabel: Record<string, string> = { urgent: "紧急", high: "高", medium: "中", low: "低" };
const statusLabel: Record<string, string> = { todo: "待办", in_progress: "进行中", done: "已完成", archived: "已归档" };
const statusDotColor: Record<string, string> = {
  todo: "bg-gray-400", in_progress: "bg-blue-500", done: "bg-green-500", archived: "bg-gray-300",
};

export default function TasksPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  const [filterDept, setFilterDept] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [depts, setDepts] = useState<Dept[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [showFilters, setShowFilters] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  // Create form state
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState("medium");
  const [newDueDate, setNewDueDate] = useState("");
  const [newDept, setNewDept] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newTags, setNewTags] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [templates, setTemplates] = useState<TaskTemplate[]>([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [templateName, setTemplateName] = useState("");

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("pageSize", "200");
      params.set("sortBy", sortBy);
      params.set("sortOrder", sortOrder);
      if (search) params.set("search", search);
      if (filterStatus) params.set("status", filterStatus);
      if (filterPriority) params.set("priority", filterPriority);
      if (filterDept) params.set("deptId", filterDept);
      if (filterCategory) params.set("categoryId", filterCategory);

      const res = await fetch(`/api/tasks?${params}`);
      const data = await res.json();
      setTasks(data.tasks || []);
    } finally {
      setLoading(false);
    }
  }, [search, filterStatus, filterPriority, filterDept, filterCategory, sortBy, sortOrder]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((d) => {
        setDepts(d.depts || []);
        setCategories(d.categories || []);
        setTags(d.tags || []);
      });
  }, []);

  useEffect(() => {
    fetch("/api/templates").then((r) => r.json()).then((d) => setTemplates(d || []));
  }, []);

  async function exportTasks() {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (filterStatus) params.set("status", filterStatus);
      if (filterDept) params.set("deptId", filterDept);
      if (filterCategory) params.set("categoryId", filterCategory);
      const res = await fetch(`/api/tasks/export?${params}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tasks_${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  async function importTasks(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/tasks/import", { method: "POST", body: formData });
      const data = await res.json();
      if (data.imported > 0) {
        alert(`成功导入 ${data.imported} 条任务${data.errors?.length > 0 ? `，${data.errors.length} 条失败` : ""}`);
        loadTasks();
      } else {
        alert("未导入任何任务");
      }
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  }

  function downloadTemplate() {
    window.open("/api/tasks/import", "_blank");
  }

  function applyTemplate(template: TaskTemplate) {
    setNewTitle(template.name);
    setNewDesc(template.description || "");
    setNewPriority(template.priority);
    setNewDept(template.deptId || "");
    setNewCategory(template.categoryId || "");
    try {
      const tagIds = JSON.parse(template.tagIds || "[]");
      setNewTags(tagIds);
    } catch {}
    setShowTemplates(false);
    setShowCreate(true);
  }

  async function saveCurrentAsTemplate() {
    if (!templateName.trim()) return;
    await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: templateName.trim(),
        description: newDesc || null,
        priority: newPriority,
        deptId: newDept || null,
        categoryId: newCategory || null,
      }),
    });
    setSaveAsTemplate(false);
    setTemplateName("");
    fetch("/api/templates").then((r) => r.json()).then((d) => setTemplates(d || []));
  }

  async function createTask() {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDesc || null,
          priority: newPriority,
          dueDate: newDueDate || null,
          deptId: newDept || null,
          categoryId: newCategory || null,
          tagIds: newTags,
          templateKey: newCategory ? true : undefined,
        }),
      });
      if (res.ok) {
        setShowCreate(false);
        setNewTitle("");
        setNewDesc("");
        setNewPriority("medium");
        setNewDueDate("");
        setNewDept("");
        setNewCategory("");
        setNewTags([]);
        loadTasks();
      }
    } finally {
      setCreating(false);
    }
  }

  async function deleteTask(id: string) {
    if (!confirm("确认删除此任务？")) return;
    await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    loadTasks();
  }

  async function quickStatusChange(id: string, status: string) {
    await fetch(`/api/tasks/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    loadTasks();
  }

  const toggleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg font-semibold text-[var(--foreground)]">任务列表</h1>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowTemplates(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
            <Copy className="w-4 h-4" /> 模板
          </button>
          <button onClick={downloadTemplate}
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
            <FileSpreadsheet className="w-4 h-4" /> 下载模板
          </button>
          <label className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
            <Upload className="w-4 h-4" />
            {importing ? "导入中..." : "导入"}
            <input type="file" accept=".xlsx,.xls" onChange={importTasks} className="hidden" disabled={importing} />
          </label>
          <button onClick={exportTasks} disabled={exporting}
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50">
            <Download className="w-4 h-4" /> {exporting ? "导出中..." : "导出Excel"}
          </button>
          <button onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors">
            <Plus className="w-4 h-4" /> 新建任务
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex items-center gap-2 mb-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="搜索任务标题或描述..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-[var(--card)] text-[var(--foreground)]"
          />
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border transition-colors ${
            showFilters || filterStatus || filterPriority || filterDept || filterCategory
              ? "border-blue-200 bg-blue-50 text-blue-700"
              : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
          }`}
        >
          <Filter className="w-4 h-4" />
          筛选
          <ChevronDown className={`w-3 h-3 transition-transform ${showFilters ? "rotate-180" : ""}`} />
        </button>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="flex flex-wrap gap-2 mb-3 p-3 bg-[var(--card)] rounded-lg border border-[var(--border)]">
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
            className="text-sm px-3 py-1.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--foreground)]">
            {statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}
            className="text-sm px-3 py-1.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--foreground)]">
            {priorityOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select value={filterDept} onChange={(e) => setFilterDept(e.target.value)}
            className="text-sm px-3 py-1.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--foreground)]">
            <option value="">全部部门</option>
            {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}
            className="text-sm px-3 py-1.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--foreground)]">
            <option value="">全部类型</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {(filterStatus || filterPriority || filterDept || filterCategory) && (
            <button onClick={() => { setFilterStatus(""); setFilterPriority(""); setFilterDept(""); setFilterCategory(""); }}
              className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] px-2">清除筛选</button>
          )}
        </div>
      )}

      {/* Task Table */}
      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
        {/* Table Header */}
        <div className="grid grid-cols-12 gap-2 px-4 py-2.5 bg-[var(--muted)] border-b border-[var(--border)] text-xs text-[var(--muted-foreground)] font-medium">
          <div className="col-span-5 flex items-center gap-1 cursor-pointer" onClick={() => toggleSort("title")}>
            任务 <ArrowUpDown className="w-3 h-3" />
          </div>
          <div className="col-span-2">来源/类型</div>
          <div className="col-span-1 cursor-pointer flex items-center gap-1" onClick={() => toggleSort("priority")}>
            优先级 <ArrowUpDown className="w-3 h-3" />
          </div>
          <div className="col-span-2 cursor-pointer flex items-center gap-1" onClick={() => toggleSort("dueDate")}>
            截止日 <ArrowUpDown className="w-3 h-3" />
          </div>
          <div className="col-span-1">状态</div>
          <div className="col-span-1 text-right">操作</div>
        </div>

        {/* Table Body */}
          {loading ? (
            <div className="px-4 py-10 text-center text-[var(--muted-foreground)] text-sm">加载中...</div>
          ) : tasks.length === 0 ? (
            <div className="px-4 py-10 text-center text-[var(--muted-foreground)] text-sm">暂无任务</div>
          ) : (
            <div className="divide-y divide-[var(--muted)]">
              {tasks.map((task) => (
                <div key={task.id} className="grid grid-cols-12 gap-2 px-4 py-2.5 hover:bg-[var(--muted)] transition-colors items-center">
                {/* Title + tags */}
                <div className="col-span-5 min-w-0">
                  <p className="text-sm text-gray-900 truncate cursor-pointer hover:text-blue-600"
                    onClick={() => router.push(`/tasks/${task.id}`)}>
                    {task.title}
                  </p>
                  {task.tags.length > 0 && (
                    <div className="flex gap-1 mt-0.5">
                      {task.tags.map(({ tag }) => (
                        <span key={tag.id} className="text-[10px] px-1.5 py-0.5 rounded-full"
                          style={{ backgroundColor: tag.color + "20", color: tag.color || "#6b7280" }}>
                          {tag.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {/* Source */}
                <div className="col-span-2 text-xs text-gray-500">
                  {task.dept?.name || "-"}{task.category ? ` / ${task.category.name}` : ""}
                </div>
                {/* Priority */}
                <div className="col-span-1">
                  <span className={`text-[11px] px-2 py-0.5 rounded-full ${priorityColor[task.priority] || priorityColor.medium}`}>
                    {priorityLabel[task.priority] || task.priority}
                  </span>
                </div>
                {/* Due date */}
                <div className="col-span-2 text-xs text-gray-500">
                  {task.dueDate ? (
                    <span className={
                      new Date(task.dueDate) < new Date() && task.status !== "done" && task.status !== "archived"
                        ? "text-red-600 font-medium" : ""
                    }>
                      {task.dueDate.slice(0, 10)}
                    </span>
                  ) : "-"}
                </div>
                {/* Status */}
                <div className="col-span-1">
                  <select
                    value={task.status}
                    onChange={(e) => quickStatusChange(task.id, e.target.value)}
                    className="text-[11px] bg-transparent border-0 text-gray-500 cursor-pointer focus:outline-none"
                  >
                    {statusOptions.filter((o) => o.value).map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                {/* Actions */}
                <div className="col-span-1 flex items-center justify-end gap-1">
                  <button onClick={() => router.push(`/tasks/${task.id}`)}
                    className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600">
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteTask(task.id)}
                    className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-600">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Task Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setShowCreate(false)}>
          <div className="bg-white rounded-xl w-full max-w-lg p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-sm font-semibold text-gray-900 mb-4">新建任务</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">标题 *</label>
                <input type="text" value={newTitle} onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="任务标题" autoFocus />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">描述</label>
                <textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} rows={3}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  placeholder="任务描述（支持 Markdown）" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">来源部门</label>
                  <select value={newDept} onChange={(e) => setNewDept(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white">
                    <option value="">选择部门</option>
                    {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">任务类型</label>
                  <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white">
                    <option value="">选择类型</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">优先级</label>
                  <select value={newPriority} onChange={(e) => setNewPriority(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white">
                    <option value="low">低</option>
                    <option value="medium">中</option>
                    <option value="high">高</option>
                    <option value="urgent">紧急</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">截止日期</label>
                  <input type="date" value={newDueDate} onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg" />
                </div>
              </div>
              {/* 文件夹模板预览 */}
              {newCategory && (() => {
                const cat = categories.find((c) => c.id === newCategory);
                if (!cat?.template) return null;
                try {
                  const tpl = JSON.parse(cat.template);
                  return (
                    <div className="bg-blue-50/50 border border-blue-100 rounded-lg p-3">
                      <div className="flex items-center gap-1.5 mb-2">
                        <Folder className="w-3.5 h-3.5 text-blue-500" />
                        <span className="text-xs font-medium text-blue-700">创建任务后将自动生成文件夹结构：</span>
                      </div>
                      <div className="text-xs text-gray-600 space-y-0.5 pl-5">
                        {Object.entries(tpl).map(([folder, subs]) => (
                          <div key={folder}>
                            <span className="text-amber-600">{folder}/</span>
                            {Array.isArray(subs) && subs.length > 0 && (
                              <span className="text-gray-400 ml-2">
                                {subs.join(", ")}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                } catch { return null; }
              })()}

              {tags.length > 0 && (
                <div>
                  <label className="block text-xs text-gray-500 mb-1">标签</label>
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((tag) => {
                      const selected = newTags.includes(tag.id);
                      return (
                        <button key={tag.id} type="button"
                          onClick={() => setNewTags(selected ? newTags.filter((t) => t !== tag.id) : [...newTags, tag.id])}
                          className="text-xs px-2 py-1 rounded-full border transition-colors"
                          style={{
                            backgroundColor: selected ? (tag.color || "#3b82f6") + "20" : "transparent",
                            borderColor: selected ? (tag.color || "#3b82f6") : "#e5e7eb",
                            color: selected ? (tag.color || "#3b82f6") : "#6b7280",
                          }}>
                          {tag.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-between mt-5">
              <button onClick={() => { setSaveAsTemplate(true); setTemplateName(newTitle || ""); }}
                className="px-3.5 py-2 text-sm text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg flex items-center gap-1">
                <Copy className="w-3.5 h-3.5" /> 存为模板
              </button>
              <div className="flex gap-2">
                <button onClick={() => setShowCreate(false)}
                  className="px-3.5 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
                <button onClick={createTask} disabled={creating || !newTitle.trim()}
                  className="px-3.5 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">
                  {creating ? "创建中..." : "创建"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Template List Modal */}
      {showTemplates && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setShowTemplates(false)}>
          <div className="bg-white rounded-xl w-full max-w-md p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-sm font-semibold text-gray-900 mb-4">任务模板</h2>
            {templates.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">暂无模板。在新建任务时点击"存为模板"可保存。</p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {templates.map((tpl) => (
                  <div key={tpl.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-50 group">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800 truncate">{tpl.name}</p>
                      {tpl.description && <p className="text-xs text-gray-400 truncate mt-0.5">{tpl.description}</p>}
                    </div>
                    <button onClick={() => applyTemplate(tpl)}
                      className="text-xs px-2.5 py-1.5 text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100">
                      使用
                    </button>
                    <button onClick={async () => {
                      await fetch(`/api/templates/${tpl.id}`, { method: "DELETE" });
                      setTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
                    }}
                      className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-600 opacity-0 group-hover:opacity-100">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end mt-4">
              <button onClick={() => setShowTemplates(false)}
                className="px-3.5 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">关闭</button>
            </div>
          </div>
        </div>
      )}

      {/* Save As Template Dialog */}
      {saveAsTemplate && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setSaveAsTemplate(false)}>
          <div className="bg-white rounded-xl w-full max-w-sm p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-sm font-semibold text-gray-900 mb-3">保存为模板</h2>
            <p className="text-xs text-gray-500 mb-3">将当前表单内容保存为模板，下次新建任务时可快速使用。</p>
            <input type="text" value={templateName} onChange={(e) => setTemplateName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4"
              placeholder="模板名称（如：月度数据报送）" autoFocus />
            <div className="flex justify-end gap-2">
              <button onClick={() => setSaveAsTemplate(false)}
                className="px-3.5 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={saveCurrentAsTemplate} disabled={!templateName.trim()}
                className="px-3.5 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
