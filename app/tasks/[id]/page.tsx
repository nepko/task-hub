"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft, Save, Trash2, Plus, Square, CheckSquare,
  Upload, File, Download, X, FolderOpen, History,
  CheckSquare as CheckAll, Square as UncheckAll, Package,
  Edit3, RotateCcw, Wand2, Folder, FileText, Link2,
} from "lucide-react";

interface Tag { id: string; name: string; color: string | null; }
interface Dept { id: string; name: string; }
interface Category { id: string; name: string; template: string | null; }
interface FileVersion { id: string; version: number; size: number; comment: string | null; createdAt: string; }
interface TaskFile {
  id: string; filename: string; originalName: string; path: string;
  folderPath: string; size: number; mimeType: string; version: number;
  createdAt: string; versions: FileVersion[];
}
interface Subtask { id: string; title: string; completed: boolean; order: number; }
interface Task {
  id: string; title: string; description: string | null;
  status: string; priority: string; dueDate: string | null;
  deptId: string | null; categoryId: string | null; customFields: string;
  dept: Dept | null; category: Category | null;
  tags: { tag: Tag }[]; files: TaskFile[]; subtasks: Subtask[];
  createdAt: string; updatedAt: string;
}

const statusOptions = [
  { value: "todo", label: "待办" }, { value: "in_progress", label: "进行中" },
  { value: "done", label: "已完成" }, { value: "archived", label: "已归档" },
];
const priorityOptions = [
  { value: "low", label: "低" }, { value: "medium", label: "中" },
  { value: "high", label: "高" }, { value: "urgent", label: "紧急" },
];
const priorityColor: Record<string, string> = {
  urgent: "bg-red-100 text-red-700", high: "bg-orange-100 text-orange-700",
  medium: "bg-blue-100 text-blue-700", low: "bg-gray-100 text-gray-600",
};

export default function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [depts, setDepts] = useState<Dept[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [newSubtask, setNewSubtask] = useState("");
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [showVersions, setShowVersions] = useState<string | null>(null);
  const [showBatchRename, setShowBatchRename] = useState(false);
  const [renameMode, setRenameMode] = useState("prefix");
  const [renamePattern, setRenamePattern] = useState("");
  const [renameReplacement, setRenameReplacement] = useState("");
  const [renameStartNum, setRenameStartNum] = useState(1);
  const [renaming, setRenaming] = useState(false);
  const [showAiSuggest, setShowAiSuggest] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("todo");
  const [priority, setPriority] = useState("medium");
  const [dueDate, setDueDate] = useState("");
  const [deptId, setDeptId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [linkedTasks, setLinkedTasks] = useState<{id: string; title: string; status: string; priority: string}[]>([]);
  const [showLinkSearch, setShowLinkSearch] = useState(false);
  const [linkSearchQuery, setLinkSearchQuery] = useState("");
  const [linkSearchResults, setLinkSearchResults] = useState<{id: string; title: string}[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [zipInspectResult, setZipInspectResult] = useState<Record<string, unknown> | null>(null);
  const [showZipInspect, setShowZipInspect] = useState(false);
  const [aiFileAction, setAiFileAction] = useState<string | null>(null);
  const [aiFileResult, setAiFileResult] = useState<string | null>(null);
  const [aiFileLoading, setAiFileLoading] = useState(false);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [previewFile, setPreviewFile] = useState<{id: string; filename: string; ext: string} | null>(null);
  const [previewData, setPreviewData] = useState<Record<string, unknown> | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadTask = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/tasks/${id}`);
      if (!res.ok) { router.push("/tasks"); return; }
      const data: Task = await res.json();
      setTask(data);
      setTitle(data.title);
      setDescription(data.description || "");
      setStatus(data.status);
      setPriority(data.priority);
      setDueDate(data.dueDate ? data.dueDate.slice(0, 10) : "");
      setDeptId(data.deptId || "");
      setCategoryId(data.categoryId || "");
      setSelectedTags(data.tags.map(({ tag }) => tag.id));
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    loadTask();
    fetch("/api/config").then((r) => r.json()).then((d) => {
      setDepts(d.depts || []);
      setCategories(d.categories || []);
      setAllTags(d.tags || []);
    });
    fetch(`/api/tasks/${id}/links`).then((r) => r.json()).then((d) => setLinkedTasks(d || [])).catch(() => {});
  }, [loadTask, id]);

  async function searchTasksForLink(query: string) {
    setLinkSearchQuery(query);
    if (query.length < 1) { setLinkSearchResults([]); return; }
    const res = await fetch(`/api/tasks?search=${encodeURIComponent(query)}&pageSize=10`);
    const data = await res.json();
    setLinkSearchResults((data.tasks || []).filter((t: {id: string}) => t.id !== id));
  }

  async function addLink(targetId: string) {
    await fetch(`/api/tasks/${id}/links`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetId }),
    });
    setShowLinkSearch(false);
    setLinkSearchQuery("");
    setLinkSearchResults([]);
    fetch(`/api/tasks/${id}/links`).then((r) => r.json()).then((d) => setLinkedTasks(d || [])).catch(() => {});
  }

  async function removeLink(targetId: string) {
    await fetch(`/api/tasks/${id}/links?id=${id}&targetId=${targetId}`, { method: "DELETE" });
    setLinkedTasks((prev) => prev.filter((t) => t.id !== targetId));
  }

  async function saveTask() {
    setSaving(true);
    try {
      const res = await fetch(`/api/tasks/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title, description, status, priority,
          dueDate: dueDate || null, deptId: deptId || null,
          categoryId: categoryId || null, tagIds: selectedTags,
        }),
      });
      if (res.ok) loadTask();
    } finally {
      setSaving(false);
    }
  }

  async function deleteTask() {
    if (!confirm("确认删除此任务及其所有文件？")) return;
    await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    router.push("/tasks");
  }

  async function addSubtask() {
    if (!newSubtask.trim()) return;
    await fetch(`/api/tasks/${id}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newSubtask.trim() }),
    });
    setNewSubtask("");
    loadTask();
  }

  async function toggleSubtask(subtaskId: string, completed: boolean) {
    await fetch(`/api/tasks/${id}/subtasks/${subtaskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !completed }),
    });
    loadTask();
  }

  async function deleteSubtask(subtaskId: string) {
    await fetch(`/api/tasks/${id}/subtasks/${subtaskId}`, { method: "DELETE" });
    loadTask();
  }

  async function uploadFile(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(fileList)) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("taskId", id);
        await fetch("/api/files", { method: "POST", body: formData });
      }
      loadTask();
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("taskId", id);
        await fetch("/api/files", { method: "POST", body: formData });
      }
      loadTask();
    } finally {
      setUploading(false);
    }
  }

  async function zipSelectedFiles() {
    if (selectedFiles.size === 0) return;
    const zipName = prompt("ZIP 文件名（留空使用默认名称）：", `files_${new Date().toISOString().slice(0, 10)}.zip`);
    if (zipName === null) return;
    const res = await fetch("/api/files/zip-create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileIds: Array.from(selectedFiles), zipName: zipName || undefined }),
    });
    if (res.ok) {
      setSelectedFiles(new Set());
      loadTask();
    }
  }

  async function inspectZip(fileId: string) {
    const res = await fetch("/api/files/zip-inspect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileId }),
    });
    if (res.ok) {
      const data = await res.json();
      setZipInspectResult(data);
      setShowZipInspect(true);
    }
  }

  async function extractZip(fileId: string) {
    if (!confirm("确认解压此 ZIP 文件？")) return;
    const res = await fetch("/api/files/zip-extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileId }),
    });
    if (res.ok) {
      const data = await res.json();
      alert(`成功解压 ${data.extracted} 个文件`);
      loadTask();
    }
  }

  async function aiFileManage(action: string) {
    setAiFileLoading(true);
    setAiFileAction(action);
    setAiFileResult(null);
    try {
      const res = await fetch("/api/ai/files", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          taskId: id,
          fileIds: selectedFiles.size > 0 ? Array.from(selectedFiles) : undefined,
        }),
      });
      const data = await res.json();
      setAiFileResult(data.result || data.error || "AI 暂无响应");
    } catch {
      setAiFileResult("AI 请求失败，请检查 API 配置");
    } finally {
      setAiFileLoading(false);
    }
  }

  async function deleteFile(fileId: string) {
    if (!confirm("确认删除此文件？")) return;
    await fetch(`/api/files/${fileId}`, { method: "DELETE" });
    loadTask();
  }

  async function createFolder() {
    if (!newFolderName.trim()) return;
    await fetch("/api/files/folder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId: id, folderPath: newFolderName.trim() }),
    });
    setShowNewFolder(false);
    setNewFolderName("");
    loadTask();
  }

  async function moveToFolder() {
    if (selectedFiles.size === 0) return;
    const target = prompt("目标文件夹名称：");
    if (target === null) return;
    await fetch("/api/files/move", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileIds: Array.from(selectedFiles), targetFolderPath: target }),
    });
    setSelectedFiles(new Set());
    loadTask();
  }

  async function previewFileContent(fileId: string, filename: string, ext: string) {
    setPreviewFile({ id: fileId, filename, ext });
    setPreviewLoading(true);
    setPreviewData(null);
    try {
      const res = await fetch(`/api/files/${fileId}/preview`);
      const data = await res.json();
      setPreviewData(data);
    } catch {
      setPreviewData({ error: "加载失败" });
    } finally {
      setPreviewLoading(false);
    }
  }

  function isPreviewable(ext: string) {
    const previewableExts = [".txt", ".md", ".csv", ".json", ".xml", ".log", ".yml", ".yaml", ".ini",
      ".js", ".ts", ".py", ".html", ".css", ".sh", ".jpg", ".jpeg", ".png", ".gif", ".svg", ".webp", ".pdf"];
    return previewableExts.includes(ext.toLowerCase());
  }

  async function batchDelete() {
    if (selectedFiles.size === 0) return;
    if (!confirm(`确认删除选中的 ${selectedFiles.size} 个文件？`)) return;
    for (const fileId of selectedFiles) {
      await fetch(`/api/files/${fileId}`, { method: "DELETE" });
    }
    setSelectedFiles(new Set());
    loadTask();
  }

  async function batchDownload() {
    if (selectedFiles.size === 0) return;
    const res = await fetch("/api/files/batch-download", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileIds: Array.from(selectedFiles) }),
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `files_${Date.now()}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function batchRename() {
    if (selectedFiles.size === 0) return;
    setRenaming(true);
    try {
      const res = await fetch("/api/files/batch-rename", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileIds: Array.from(selectedFiles),
          mode: renameMode,
          prefix: renameMode === "prefix" ? renamePattern : undefined,
          suffix: renameMode === "suffix" ? renamePattern : undefined,
          pattern: (renameMode === "replace" || renameMode === "template") ? renamePattern : undefined,
          replacement: renameReplacement,
          startNumber: renameStartNum,
        }),
      });
      if (res.ok) {
        setShowBatchRename(false);
        setSelectedFiles(new Set());
        loadTask();
      }
    } finally {
      setRenaming(false);
    }
  }

  async function restoreVersion(fileId: string, version: number) {
    if (!confirm(`确认回滚到 v${version}？当前版本会被保存。`)) return;
    await fetch(`/api/files/${fileId}/versions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version }),
    });
    loadTask();
  }

  function toggleFileSelect(fileId: string) {
    const next = new Set(selectedFiles);
    next.has(fileId) ? next.delete(fileId) : next.add(fileId);
    setSelectedFiles(next);
  }

  function selectAllFiles() {
    if (!task) return;
    setSelectedFiles(new Set(task.files.map((f) => f.id)));
  }

  function formatSize(bytes: number) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  async function aiSuggest(action: string) {
    setAiLoading(true);
    setShowAiSuggest(true);
    setAiResult(null);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          taskId: id,
          taskTitle: task?.title,
          taskDescription: task?.description,
          files: task?.files.map((f) => f.filename),
        }),
      });
      const data = await res.json();
      setAiResult(data.result || data.error || "AI 暂无响应");
    } catch {
      setAiResult("AI 请求失败，请检查 API 配置");
    } finally {
      setAiLoading(false);
    }
  }

  if (loading) return <div className="flex items-center justify-center h-64 text-gray-400 text-sm">加载中...</div>;
  if (!task) return null;

  return (
    <div className="max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <button onClick={() => router.back()} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h1 className="text-lg font-semibold text-gray-900 flex-1 truncate">{task.title}</h1>
        <button onClick={deleteTask} className="flex items-center gap-1.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg">
          <Trash2 className="w-4 h-4" /> 删除
        </button>
        <button onClick={saveTask} disabled={saving}
          className="flex items-center gap-1.5 px-3.5 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
          <Save className="w-4 h-4" /> {saving ? "保存中..." : "保存"}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-5">
        {/* Left: Main content */}
        <div className="col-span-2 space-y-4">
          {/* Title */}
          <div>
            <label className="block text-xs text-gray-500 mb-1">标题</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs text-gray-500 mb-1">描述</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={6}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
              placeholder="任务描述（支持 Markdown）" />
          </div>

          {/* Subtasks */}
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h3 className="text-sm font-medium text-gray-700 mb-3">子任务</h3>
            {task.subtasks.length > 0 && (
              <div className="space-y-1.5 mb-3">
                {task.subtasks.map((st) => (
                  <div key={st.id} className="flex items-center gap-2 group">
                    <button onClick={() => toggleSubtask(st.id, st.completed)} className="flex-shrink-0">
                      {st.completed ? <CheckSquare className="w-4 h-4 text-green-500" /> : <Square className="w-4 h-4 text-gray-300" />}
                    </button>
                    <span className={`text-sm flex-1 ${st.completed ? "line-through text-gray-400" : "text-gray-700"}`}>{st.title}</span>
                    <button onClick={() => deleteSubtask(st.id)} className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-gray-100">
                      <X className="w-3 h-3 text-gray-400" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input type="text" value={newSubtask} onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addSubtask()}
                className="flex-1 px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="添加子任务..." />
              <button onClick={addSubtask} disabled={!newSubtask.trim()}
                className="px-3 py-1.5 text-sm bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Files */}
          <div className={`bg-white rounded-lg border p-4 transition-colors ${dragOver ? "border-blue-400 bg-blue-50/30" : "border-gray-200"}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-medium text-gray-700">附件 ({task.files.length})</h3>
                <a href={`/tasks/${id}/files`}
                  className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-0.5">
                  <FolderOpen className="w-3 h-3" /> 全屏管理
                </a>
              </div>
              <div className="flex items-center gap-1.5">
                {selectedFiles.size > 0 && (
                  <>
                    <button onClick={batchDownload} className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-gray-100 rounded-lg hover:bg-gray-200">
                      <Package className="w-3.5 h-3.5" /> 打包下载 ({selectedFiles.size})
                    </button>
                    <button onClick={zipSelectedFiles} className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-gray-100 rounded-lg hover:bg-gray-200">
                      <Package className="w-3.5 h-3.5" /> 压缩为ZIP ({selectedFiles.size})
                    </button>
                    <button onClick={() => setShowBatchRename(true)} className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-gray-100 rounded-lg hover:bg-gray-200">
                      <Edit3 className="w-3.5 h-3.5" /> 批量重命名
                    </button>
                    <button onClick={moveToFolder} className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-gray-100 rounded-lg hover:bg-gray-200">
                      <Folder className="w-3.5 h-3.5" /> 移动到
                    </button>
                    <button onClick={batchDelete} className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-red-600 bg-red-50 rounded-lg hover:bg-red-100">
                      <Trash2 className="w-3.5 h-3.5" /> 删除选中
                    </button>
                    <button onClick={() => setSelectedFiles(new Set())} className="text-xs text-gray-400 px-1">取消</button>
                  </>
                )}
                {selectedFiles.size === 0 && task.files.length > 0 && (
                  <button onClick={selectAllFiles} className="text-xs text-gray-400 hover:text-gray-600 px-1.5">全选</button>
                )}
                {showNewFolder ? (
                  <div className="flex items-center gap-1.5">
                    <input type="text" value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && createFolder()}
                      className="w-32 px-2 py-1 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="文件夹名称" autoFocus />
                    <button onClick={createFolder} disabled={!newFolderName.trim()}
                      className="px-2 py-1 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">创建</button>
                    <button onClick={() => { setShowNewFolder(false); setNewFolderName(""); }}
                      className="px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 rounded-lg">取消</button>
                  </div>
                ) : (
                  <button onClick={() => setShowNewFolder(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-500 bg-gray-100 rounded-lg hover:bg-gray-200">
                    <Folder className="w-4 h-4" /> 新建文件夹
                  </button>
                )}
                <label className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-gray-100 rounded-lg hover:bg-gray-200 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  {uploading ? "上传中..." : "上传文件"}
                  <input type="file" multiple onChange={uploadFile} className="hidden" disabled={uploading} />
                </label>
              </div>
            </div>
            {task.files.length === 0 ? (
              <div className="text-center py-6 text-gray-400 text-sm">
                <Upload className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                {dragOver ? "松开鼠标上传文件" : "拖拽文件到此处上传，或点击上方按钮"}
              </div>
            ) : (() => {
              // 按 folderPath 分组
              const grouped = new Map<string, typeof task.files>();
              for (const f of task.files) {
                const fp = f.folderPath || "根目录";
                if (!grouped.has(fp)) grouped.set(fp, []);
                grouped.get(fp)!.push(f);
              }
              const sortedGroups = Array.from(grouped.entries()).sort(([a], [b]) => {
                if (a === "根目录") return -1;
                if (b === "根目录") return 1;
                return a.localeCompare(b);
              });

              return (
                <div className="space-y-2">
                  {sortedGroups.map(([folderPath, files]) => (
                    <div key={folderPath}>
                      {sortedGroups.length > 1 && (
                        <div className="flex items-center gap-1.5 px-2 py-1 mb-0.5">
                          <Folder className="w-3.5 h-3.5 text-amber-500" />
                          <span className="text-xs font-medium text-gray-500">{folderPath}</span>
                          <span className="text-[10px] text-gray-400">({files.length})</span>
                        </div>
                      )}
                      <div className="space-y-0.5">
                        {files.map((file) => (
                          <div key={file.id}>
                            <div className={`flex items-center gap-2.5 px-3 py-2 rounded-lg group transition-colors ${
                              selectedFiles.has(file.id) ? "bg-blue-50" : "hover:bg-gray-50"
                            }`}>
                              <button onClick={() => toggleFileSelect(file.id)} className="flex-shrink-0">
                                {selectedFiles.has(file.id)
                                  ? <CheckSquare className="w-4 h-4 text-blue-500" />
                                  : <Square className="w-4 h-4 text-gray-300" />}
                              </button>
                              <File className="w-4 h-4 text-gray-400 flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm text-gray-700 truncate">{file.filename}</p>
                                <p className="text-[11px] text-gray-400">{formatSize(file.size)} · v{file.version}{file.folderPath ? ` · ${file.folderPath}` : ""}</p>
                              </div>
                              <div className="flex items-center gap-1">
                                {file.filename.endsWith(".zip") && (
                                  <>
                                    <button onClick={() => inspectZip(file.id)}
                                      className="p-1 rounded hover:bg-gray-100 text-gray-400" title="探查内容">
                                      <FolderOpen className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={() => extractZip(file.id)}
                                      className="p-1 rounded hover:bg-gray-100 text-gray-400" title="解压">
                                      <Package className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                                <button onClick={() => setShowVersions(showVersions === file.id ? null : file.id)}
                                  className="p-1 rounded hover:bg-gray-100 text-gray-400" title="版本历史">
                                  <History className="w-3.5 h-3.5" />
                                </button>
                                {isPreviewable(file.filename.split('.').pop() ? '.' + file.filename.split('.').pop() : '') && (
                                  <button onClick={() => previewFileContent(file.id, file.filename, file.filename.split('.').pop() || '')}
                                    className="p-1 rounded hover:bg-gray-100 text-gray-400" title="预览">
                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                  </button>
                                )}
                                <a href={`/api/files/${file.id}`} className="p-1 rounded hover:bg-gray-100 text-gray-400" title="下载">
                                  <Download className="w-3.5 h-3.5" />
                                </a>
                                <button onClick={() => deleteFile(file.id)} className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-600" title="删除">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            {/* Version History */}
                            {showVersions === file.id && (
                              <div className="ml-10 mr-3 mb-2 p-3 bg-gray-50 rounded-lg border border-gray-100">
                                <p className="text-xs font-medium text-gray-500 mb-2">版本历史 (v{file.version})</p>
                                {file.versions.length === 0 ? (
                                  <p className="text-xs text-gray-400">暂无历史版本</p>
                                ) : (
                                  <div className="space-y-1.5">
                                    {file.versions.map((ver) => (
                                      <div key={ver.id} className="flex items-center gap-2 text-xs">
                                        <span className="text-gray-500 w-8">v{ver.version}</span>
                                        <span className="text-gray-400 flex-1">{formatSize(ver.size)}</span>
                                        <span className="text-gray-400">{new Date(ver.createdAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
                                        <button onClick={() => restoreVersion(file.id, ver.version)}
                                          className="flex items-center gap-0.5 text-blue-600 hover:text-blue-700">
                                          <RotateCcw className="w-3 h-3" /> 恢复
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>

        {/* Right: Meta sidebar */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-gray-500 mb-1">状态</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white">
              {statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1">优先级</label>
            <div className="flex flex-wrap gap-1.5">
              {priorityOptions.map((o) => (
                <button key={o.value} onClick={() => setPriority(o.value)}
                  className={`text-xs px-2.5 py-1.5 rounded-lg border transition-colors ${
                    priority === o.value
                      ? priorityColor[o.value] + " border-transparent font-medium"
                      : "border-gray-200 text-gray-500 hover:bg-gray-50"
                  }`}>{o.label}</button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1">截止日期</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg" />
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1">来源部门</label>
            <select value={deptId} onChange={(e) => setDeptId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white">
              <option value="">无</option>
              {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1">任务类型</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white">
              <option value="">无</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          {allTags.length > 0 && (
            <div>
              <label className="block text-xs text-gray-500 mb-1">标签</label>
              <div className="flex flex-wrap gap-1.5">
                {allTags.map((tag) => {
                  const sel = selectedTags.includes(tag.id);
                  return (
                    <button key={tag.id}
                      onClick={() => setSelectedTags(sel ? selectedTags.filter((t) => t !== tag.id) : [...selectedTags, tag.id])}
                      className="text-xs px-2 py-1 rounded-full border transition-colors"
                      style={{
                        backgroundColor: sel ? (tag.color || "#3b82f6") + "20" : "transparent",
                        borderColor: sel ? (tag.color || "#3b82f6") : "#e5e7eb",
                        color: sel ? (tag.color || "#3b82f6") : "#6b7280",
                      }}>{tag.name}</button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Linked Tasks */}
          <div className="pt-3 border-t border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs text-gray-500">关联任务</label>
              <button onClick={() => setShowLinkSearch(!showLinkSearch)}
                className="text-xs text-blue-600 hover:text-blue-700">+ 添加</button>
            </div>
            {showLinkSearch && (
              <div className="mb-2">
                <input type="text" value={linkSearchQuery}
                  onChange={(e) => searchTasksForLink(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="搜索任务标题..." autoFocus />
                {linkSearchResults.length > 0 && (
                  <div className="mt-1 border border-gray-100 rounded-lg max-h-32 overflow-y-auto">
                    {linkSearchResults.map((r) => (
                      <button key={r.id} onClick={() => addLink(r.id)}
                        className="w-full text-left px-2.5 py-1.5 text-xs text-gray-700 hover:bg-blue-50 truncate">
                        {r.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {linkedTasks.length > 0 ? (
              <div className="space-y-1">
                {linkedTasks.map((lt) => (
                  <div key={lt.id} className="flex items-center gap-2 group">
                    <a href={`/tasks/${lt.id}`} className="flex-1 text-xs text-gray-700 hover:text-blue-600 truncate">{lt.title}</a>
                    <button onClick={() => removeLink(lt.id)}
                      className="p-0.5 opacity-0 group-hover:opacity-100 hover:bg-gray-100 rounded">
                      <X className="w-3 h-3 text-gray-400" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              !showLinkSearch && <p className="text-xs text-gray-400">暂无关联</p>
            )}
          </div>

          {/* AI Actions */}
          <div className="pt-3 border-t border-gray-100">
            <label className="block text-xs text-gray-500 mb-2">AI 助手</label>
            <div className="space-y-1.5">
              <p className="text-[10px] text-gray-400 mb-1">任务管理</p>
              <button onClick={() => aiSuggest("decompose-task")}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 bg-gray-50 rounded-lg hover:bg-gray-100">
                <Wand2 className="w-3.5 h-3.5 text-purple-500" /> 拆解子任务
              </button>
              <button onClick={() => aiSuggest("suggest-priority")}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 bg-gray-50 rounded-lg hover:bg-gray-100">
                <Wand2 className="w-3.5 h-3.5 text-blue-500" /> 建议优先级
              </button>
              <button onClick={() => aiSuggest("summarize")}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 bg-gray-50 rounded-lg hover:bg-gray-100">
                <Wand2 className="w-3.5 h-3.5 text-green-500" /> 任务摘要
              </button>
              <p className="text-[10px] text-gray-400 mb-1 mt-2">文件管理</p>
              <button onClick={() => aiFileManage("organize")}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 bg-gray-50 rounded-lg hover:bg-gray-100">
                <FolderOpen className="w-3.5 h-3.5 text-amber-500" /> 整理归档建议
              </button>
              <button onClick={() => aiFileManage("rename-suggest")}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 bg-gray-50 rounded-lg hover:bg-gray-100">
                <Edit3 className="w-3.5 h-3.5 text-blue-500" /> 智能重命名
              </button>
              <button onClick={() => aiFileManage("summarize")}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 bg-gray-50 rounded-lg hover:bg-gray-100">
                <FileText className="w-3.5 h-3.5 text-green-500" /> 文件内容摘要
              </button>
              <button onClick={() => aiFileManage("classify")}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 bg-gray-50 rounded-lg hover:bg-gray-100">
                <Folder className="w-3.5 h-3.5 text-purple-500" /> 文件分类建议
              </button>
              <button onClick={() => aiFileManage("duplicate-check")}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 bg-gray-50 rounded-lg hover:bg-gray-100">
                <CheckSquare className="w-3.5 h-3.5 text-red-500" /> 查重检测
              </button>
            </div>
          </div>

          {/* AI Result */}
          {(showAiSuggest || aiFileAction) && (
            <div className="p-3 bg-purple-50 rounded-lg border border-purple-100">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-purple-700">AI 建议</span>
                <button onClick={() => { setShowAiSuggest(false); setAiFileAction(null); }} className="text-purple-400 hover:text-purple-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {(aiLoading || aiFileLoading) ? (
                <p className="text-xs text-purple-500">思考中...</p>
              ) : (
                <p className="text-xs text-purple-800 whitespace-pre-wrap">{aiFileResult || aiResult}</p>
              )}
            </div>
          )}

          <div className="pt-3 border-t border-gray-100 space-y-1">
            <p className="text-[11px] text-gray-400">创建: {new Date(task.createdAt).toLocaleString("zh-CN")}</p>
            <p className="text-[11px] text-gray-400">更新: {new Date(task.updatedAt).toLocaleString("zh-CN")}</p>
          </div>
        </div>
      </div>

      {/* File Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => { setPreviewFile(null); setPreviewData(null); }}>
          <div className="bg-white rounded-xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-900 truncate">{previewFile.filename}</h3>
              <button onClick={() => { setPreviewFile(null); setPreviewData(null); }}
                className="p-1 rounded hover:bg-gray-100 text-gray-400"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex-1 overflow-auto p-5">
              {previewLoading ? (
                <div className="flex items-center justify-center h-40 text-gray-400 text-sm">加载中...</div>
              ) : previewData?.error ? (
                <div className="text-center py-10 text-red-400 text-sm">{previewData.error as string}</div>
              ) : previewData?.type === "image" ? (
                <div className="flex justify-center">
                  <img src={previewData.dataUrl as string} alt={previewFile.filename}
                    className="max-w-full max-h-[70vh] object-contain rounded-lg" />
                </div>
              ) : previewData?.type === "pdf" ? (
                <iframe src={previewData.dataUrl as string} className="w-full h-[70vh] border-0 rounded-lg" />
              ) : previewData?.type === "text" ? (
                <div>
                  {(previewData.truncated as boolean) && (
                    <p className="text-xs text-amber-600 mb-2">内容过长，仅显示前 50KB</p>
                  )}
                  <pre className="text-xs text-gray-700 bg-gray-50 p-4 rounded-lg overflow-auto max-h-[70vh] whitespace-pre-wrap font-mono">
                    {previewData.content as string}
                  </pre>
                </div>
              ) : (
                <div className="text-center py-10 text-gray-400 text-sm">
                  不支持预览此文件格式
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ZIP Inspect Modal */}
      {showZipInspect && zipInspectResult && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setShowZipInspect(false)}>
          <div className="bg-white rounded-xl w-full max-w-lg p-5 shadow-xl max-h-[80vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-sm font-semibold text-gray-900 mb-3">ZIP 内容探查</h2>
            <div className="flex items-center gap-4 mb-3 text-xs text-gray-500">
              <span>{(zipInspectResult as Record<string, unknown>).entryCount as number} 个条目</span>
              <span>原始大小: {formatSize((zipInspectResult as Record<string, unknown>).totalSize as number)}</span>
              <span>压缩后: {formatSize((zipInspectResult as Record<string, unknown>).compressedSize as number)}</span>
              <span>压缩率: {(zipInspectResult as Record<string, unknown>).compressionRatio as number}%</span>
            </div>
            <div className="flex-1 overflow-y-auto border border-gray-100 rounded-lg">
              {((zipInspectResult as Record<string, unknown>).entries as {name: string; size: number; dir: boolean}[]).map((entry, i) => (
                <div key={i} className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-gray-50">
                  {entry.dir ? <Folder className="w-4 h-4 text-amber-500" /> : <File className="w-4 h-4 text-gray-400" />}
                  <span className="flex-1 text-gray-700 truncate">{entry.name}</span>
                  {!entry.dir && <span className="text-xs text-gray-400">{formatSize(entry.size)}</span>}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setShowZipInspect(false)}
                className="px-3.5 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">关闭</button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Rename Modal */}
      {showBatchRename && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setShowBatchRename(false)}>
          <div className="bg-white rounded-xl w-full max-w-md p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-sm font-semibold text-gray-900 mb-4">批量重命名 ({selectedFiles.size} 个文件)</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">重命名模式</label>
                <select value={renameMode} onChange={(e) => setRenameMode(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white">
                  <option value="prefix">添加前缀</option>
                  <option value="suffix">添加后缀</option>
                  <option value="sequence">序号重命名 (001, 002, ...)</option>
                  <option value="replace">查找替换</option>
                  <option value="template">模板重命名</option>
                </select>
              </div>
              {(renameMode === "prefix" || renameMode === "suffix" || renameMode === "template") && (
                <div>
                  <label className="block text-xs text-gray-500 mb-1">
                    {renameMode === "prefix" ? "前缀" : renameMode === "suffix" ? "后缀" : "模板（{n}=原名 {i}=序号 {d}=日期）"}
                  </label>
                  <input type="text" value={renamePattern} onChange={(e) => setRenamePattern(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder={renameMode === "template" ? "{d}_{n}" : ""} />
                </div>
              )}
              {renameMode === "replace" && (
                <>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">查找</label>
                    <input type="text" value={renamePattern} onChange={(e) => setRenamePattern(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">替换为</label>
                    <input type="text" value={renameReplacement} onChange={(e) => setRenameReplacement(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </>
              )}
              {renameMode === "sequence" && (
                <div>
                  <label className="block text-xs text-gray-500 mb-1">起始编号</label>
                  <input type="number" value={renameStartNum} onChange={(e) => setRenameStartNum(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowBatchRename(false)}
                className="px-3.5 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={batchRename} disabled={renaming}
                className="px-3.5 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
                {renaming ? "重命名中..." : "执行重命名"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
