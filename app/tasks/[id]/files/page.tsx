"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft, Upload, FolderPlus, Folder, FolderOpen, File, FileText, FileSpreadsheet,
  Image, FileCode, FileArchive, Film, Music, Download, Trash2, Edit3, Package,
  Search, Grid, List, ChevronRight, ChevronDown, History, RotateCcw, Eye, X,
  CheckSquare, Square, ArrowUpDown, Wand2, MoreVertical, Move, Copy, Star,
  Scissors, FileImage, FileType, Archive, Filter, HardDrive, Clock,
} from "lucide-react";

interface TaskFile {
  id: string; filename: string; originalName: string; path: string;
  folderPath: string; size: number; mimeType: string; version: number;
  createdAt: string; versions: { id: string; version: number; size: number; comment: string | null; createdAt: string }[];
}

interface Task {
  id: string; title: string; status: string; priority: string;
  dept: { name: string } | null; category: { name: string } | null;
}

interface FolderNode {
  name: string;
  path: string;
  fileCount: number;
  children: FolderNode[];
}

function formatSize(bytes?: number) {
  if (!bytes || bytes === 0) return "";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function getFileIcon(ext?: string) {
  if (!ext) return <File className="w-5 h-5 text-gray-400" />;
  const e = ext.toLowerCase();
  if ([".jpg", ".jpeg", ".png", ".gif", ".svg", ".webp", ".bmp"].includes(e)) return <Image className="w-5 h-5 text-pink-500" />;
  if ([".pdf"].includes(e)) return <FileText className="w-5 h-5 text-red-500" />;
  if ([".doc", ".docx"].includes(e)) return <FileText className="w-5 h-5 text-blue-600" />;
  if ([".xls", ".xlsx", ".csv"].includes(e)) return <FileSpreadsheet className="w-5 h-5 text-green-600" />;
  if ([".ppt", ".pptx"].includes(e)) return <FileText className="w-5 h-5 text-orange-500" />;
  if ([".js", ".ts", ".py", ".json", ".html", ".css"].includes(e)) return <FileCode className="w-5 h-5 text-purple-500" />;
  if ([".zip", ".rar", ".7z"].includes(e)) return <FileArchive className="w-5 h-5 text-yellow-600" />;
  if ([".mp4", ".avi", ".mov"].includes(e)) return <Film className="w-5 h-5 text-indigo-500" />;
  if ([".mp3", ".wav"].includes(e)) return <Music className="w-5 h-5 text-teal-500" />;
  return <File className="w-5 h-5 text-gray-400" />;
}

function isImage(ext: string) {
  return [".jpg", ".jpeg", ".png", ".gif", ".svg", ".webp"].includes(ext.toLowerCase());
}

function getExt(filename: string) {
  const dot = filename.lastIndexOf(".");
  return dot >= 0 ? filename.slice(dot) : "";
}

export default function TaskFilesPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [task, setTask] = useState<Task | null>(null);
  const [files, setFiles] = useState<TaskFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentFolder, setCurrentFolder] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "date" | "size">("name");
  const [dragOver, setDragOver] = useState(false);
  const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);
  const [draggingFiles, setDraggingFiles] = useState<Set<string>>(new Set());
  const [uploading, setUploading] = useState(false);
  const [showVersions, setShowVersions] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<TaskFile | null>(null);
  const [previewData, setPreviewData] = useState<Record<string, unknown> | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [showBatchRename, setShowBatchRename] = useState(false);
  const [renameMode, setRenameMode] = useState("prefix");
  const [renamePattern, setRenamePattern] = useState("");
  const [renameReplacement, setRenameReplacement] = useState("");
  const [renameStartNum, setRenameStartNum] = useState(1);
  const [renaming, setRenaming] = useState(false);
  const [folderTree, setFolderTree] = useState<FolderNode[]>([]);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set([""]));
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renamingFolderPath, setRenamingFolderPath] = useState<string | null>(null);
  const [folderRenameValue, setFolderRenameValue] = useState("");
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [contextMenuPos, setContextMenuPos] = useState({ x: 0, y: 0 });
  const [contextTarget, setContextTarget] = useState<{ type: "file" | "folder"; data: TaskFile | string } | null>(null);
  const [fileTypeFilter, setFileTypeFilter] = useState<"all" | "image" | "doc" | "archive" | "other">("all");
  const [showCopyDialog, setShowCopyDialog] = useState(false);
  const [copyTargetFolder, setCopyTargetFolder] = useState("");
  const [storageStats, setStorageStats] = useState<{ totalSize: number; fileCount: number; byType: Record<string, number> } | null>(null);
  const [globalSearch, setGlobalSearch] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ [key: string]: number }>({});
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const [taskRes, filesRes] = await Promise.all([
        fetch(`/api/tasks/${id}`),
        fetch(`/api/files?taskId=${id}`),
      ]);
      if (!taskRes.ok) { router.push("/tasks"); return; }
      const taskData = await taskRes.json();
      const filesData = await filesRes.json();
      setTask(taskData);
      setFiles(filesData || []);
      buildFolderTree(filesData || []);
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => { loadFiles(); }, [loadFiles]);

  function buildFolderTree(allFiles: TaskFile[]) {
    const root: FolderNode[] = [];
    const map = new Map<string, FolderNode>();

    // 收集所有文件夹路径
    const folderPaths = new Set<string>();
    folderPaths.add("");
    for (const f of allFiles) {
      if (f.folderPath) {
        folderPaths.add(f.folderPath);
        // 也添加父路径
        const parts = f.folderPath.split("/");
        for (let i = 1; i < parts.length; i++) {
          folderPaths.add(parts.slice(0, i).join("/"));
        }
      }
    }

    // 构建树
    for (const fp of Array.from(folderPaths).sort()) {
      const node: FolderNode = {
        name: fp.split("/").pop() || "根目录",
        path: fp,
        fileCount: allFiles.filter((f) => f.folderPath === fp).length,
        children: [],
      };
      map.set(fp, node);

      if (!fp) {
        root.push(node);
      } else {
        const parentPath = fp.split("/").slice(0, -1).join("/");
        const parent = map.get(parentPath);
        if (parent) {
          parent.children.push(node);
        } else {
          root.push(node);
        }
      }
    }

    setFolderTree(root);
  }

  // 当前文件夹的文件（支持全局搜索）
  const currentFiles = (globalSearch ? files : files.filter((f) => f.folderPath === currentFolder))
    .filter((f) => !searchQuery || f.filename.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => {
      if (sortBy === "size") return b.size - a.size;
      if (sortBy === "date") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return a.filename.localeCompare(b.filename);
    });

  // 当前文件夹的子文件夹
  const subFolders = (() => {
    const prefix = currentFolder ? currentFolder + "/" : "";
    const childPaths = new Set<string>();
    for (const f of files) {
      if (f.folderPath.startsWith(prefix) && f.folderPath !== currentFolder) {
        const relative = f.folderPath.slice(prefix.length);
        const firstSegment = relative.split("/")[0];
        childPaths.add(prefix + firstSegment);
      }
    }
    return Array.from(childPaths).sort().map((p) => ({
      path: p,
      name: p.split("/").pop()!,
      fileCount: files.filter((f) => f.folderPath === p).length,
    }));
  })();

  const breadcrumbs = currentFolder ? currentFolder.split("/") : [];

  async function uploadFiles(fileList: FileList) {
    setUploading(true);
    try {
      for (const file of Array.from(fileList)) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("taskId", id);
        formData.append("folderPath", currentFolder);
        await fetch("/api/files", { method: "POST", body: formData });
      }
      loadFiles();
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const internalData = e.dataTransfer.getData("text/plain");
    if (internalData) {
      try {
        const ids = JSON.parse(internalData) as string[];
        if (ids.length > 0) moveFilesToFolder(ids, currentFolder);
      } catch {}
    } else if (e.dataTransfer.files.length > 0) {
      uploadFilesWithProgress(e.dataTransfer.files);
    }
  }

  async function createFolder() {
    if (!newFolderName.trim()) return;
    const fullPath = currentFolder ? `${currentFolder}/${newFolderName.trim()}` : newFolderName.trim();
    await fetch("/api/files/folder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId: id, folderPath: fullPath }),
    });
    setShowNewFolder(false);
    setNewFolderName("");
    loadFiles();
  }

  async function deleteFile(fileId: string) {
    if (!confirm("确认删除此文件？")) return;
    await fetch(`/api/files/${fileId}`, { method: "DELETE" });
    loadFiles();
  }

  async function batchDelete() {
    if (selectedFiles.size === 0) return;
    if (!confirm(`确认删除选中的 ${selectedFiles.size} 个文件？`)) return;
    for (const fid of selectedFiles) {
      await fetch(`/api/files/${fid}`, { method: "DELETE" });
    }
    setSelectedFiles(new Set());
    loadFiles();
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
    a.href = url; a.download = `files_${Date.now()}.zip`; a.click();
    URL.revokeObjectURL(url);
  }

  async function zipSelected() {
    if (selectedFiles.size === 0) return;
    const zipName = prompt("ZIP 文件名：", `${task?.title || "files"}_${new Date().toISOString().slice(0, 10)}.zip`);
    if (zipName === null) return;
    await fetch("/api/files/zip-create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileIds: Array.from(selectedFiles), zipName: zipName || undefined }),
    });
    setSelectedFiles(new Set());
    loadFiles();
  }

  async function moveToFolder() {
    if (selectedFiles.size === 0) return;
    const target = prompt("目标文件夹：");
    if (target === null) return;
    await fetch("/api/files/move", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileIds: Array.from(selectedFiles), targetFolderPath: target }),
    });
    setSelectedFiles(new Set());
    loadFiles();
  }

  async function moveFilesToFolder(fileIds: string[], targetFolderPath: string) {
    if (fileIds.length === 0) return;
    await fetch("/api/files/move", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileIds, targetFolderPath }),
    });
    setSelectedFiles(new Set());
    loadFiles();
  }

  async function batchRename() {
    if (selectedFiles.size === 0) return;
    setRenaming(true);
    try {
      await fetch("/api/files/batch-rename", {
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
      setShowBatchRename(false);
      setSelectedFiles(new Set());
      loadFiles();
    } finally {
      setRenaming(false);
    }
  }

  async function restoreVersion(fileId: string, version: number) {
    if (!confirm(`确认回滚到 v${version}？`)) return;
    await fetch(`/api/files/${fileId}/versions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version }),
    });
    loadFiles();
  }

  async function previewFileContent(file: TaskFile) {
    setPreviewFile(file);
    setPreviewLoading(true);
    setPreviewData(null);
    try {
      const res = await fetch(`/api/files/${file.id}/preview`);
      setPreviewData(await res.json());
    } catch {
      setPreviewData({ error: "加载失败" });
    } finally {
      setPreviewLoading(false);
    }
  }

  // 存储统计
  async function fetchStorageStats() {
    try {
      const res = await fetch(`/api/files/stats?taskId=${id}`);
      setStorageStats(await res.json());
    } catch {}
  }

  // 内联重命名
  async function renameFileInline(fileId: string) {
    const newName = renameValue.trim();
    if (!newName) { setRenamingFileId(null); return; }
    await fetch(`/api/files/${fileId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename: newName }),
    });
    setRenamingFileId(null);
    loadFiles();
  }

  // 复制到目标文件夹
  async function copyFilesToFolder(fileIds: string[], targetFolderPath: string) {
    if (fileIds.length === 0) return;
    await fetch("/api/files/copy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileIds, targetFolderPath }),
    });
    setSelectedFiles(new Set());
    setShowCopyDialog(false);
    loadFiles();
  }

  // 右键菜单
  function handleContextMenu(e: React.MouseEvent, type: "file" | "folder", data: TaskFile | string) {
    e.preventDefault();
    e.stopPropagation();
    setContextMenuPos({ x: e.clientX, y: e.clientY });
    setContextTarget({ type, data });
    setShowContextMenu(true);
  }

  // 带进度的上传
  function uploadFilesWithProgress(fileList: FileList) {
    setUploading(true);
    const uploads = Array.from(fileList).map((file) => {
      return new Promise<void>((resolve) => {
        const xhr = new XMLHttpRequest();
        const key = file.name + Date.now();
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            setUploadProgress((prev) => ({ ...prev, [key]: Math.round(e.loaded / e.total * 100) }));
          }
        };
        xhr.onload = () => {
          setUploadProgress((prev) => { const n = { ...prev }; delete n[key]; return n; });
          resolve();
        };
        xhr.onerror = () => resolve();
        const formData = new FormData();
        formData.append("file", file);
        formData.append("taskId", id);
        formData.append("folderPath", currentFolder);
        xhr.open("POST", "/api/files");
        xhr.send(formData);
      });
    });
    Promise.all(uploads).then(() => { setUploading(false); loadFiles(); });
  }

  // 点击外部关闭右键菜单
  useEffect(() => {
    if (!showContextMenu) return;
    function handleClickOutside(e: MouseEvent) {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setShowContextMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showContextMenu]);

  // 文件类型筛选
  const filteredFiles = fileTypeFilter === "all" ? currentFiles : currentFiles.filter((f) => {
    const ext = getExt(f.filename).toLowerCase();
    if (fileTypeFilter === "image") return [".jpg",".jpeg",".png",".gif",".svg",".webp",".bmp"].includes(ext);
    if (fileTypeFilter === "doc") return [".pdf",".doc",".docx",".xls",".xlsx",".ppt",".pptx"].some(d => ext.endsWith(d));
    if (fileTypeFilter === "archive") return [".zip",".rar",".7z",".tar",".gz"].includes(ext);
    return !["image","doc","archive"].includes(fileTypeFilter);
  });

  // 键盘快捷键
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.target as HTMLElement).tagName === "INPUT" || (e.target as HTMLElement).tagName === "TEXTAREA") return;
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedFiles.size > 0) { e.preventDefault(); batchDelete(); }
      } else if (e.key === "F2") {
        e.preventDefault();
        if (selectedFiles.size === 1) {
          const fid = Array.from(selectedFiles)[0];
          const file = files.find(f => f.id === fid);
          if (file) { setRenamingFileId(fid); setRenameValue(file.filename); }
        }
      } else if (e.ctrlKey && e.key === "a") {
        e.preventDefault();
        selectAll();
      } else if (e.ctrlKey && e.key === "c") {
        // 复制模式：标记选中的文件 ID 到 clipboard（用 sessionStorage 模拟）
        if (selectedFiles.size > 0) {
          sessionStorage.setItem("fileClipboard", JSON.stringify({ ids: Array.from(selectedFiles), action: "copy" }));
        }
      } else if (e.ctrlKey && e.key === "x") {
        if (selectedFiles.size > 0) {
          sessionStorage.setItem("fileClipboard", JSON.stringify({ ids: Array.from(selectedFiles), action: "move" }));
        }
      } else if (e.ctrlKey && e.key === "v") {
        const raw = sessionStorage.getItem("fileClipboard");
        if (raw) {
          const { ids, action } = JSON.parse(raw);
          if (action === "copy") copyFilesToFolder(ids, currentFolder);
          else moveFilesToFolder(ids, currentFolder);
          sessionStorage.removeItem("fileClipboard");
        }
      } else if (e.key === "Escape") {
        setSelectedFiles(new Set());
        setRenamingFileId(null);
        setShowContextMenu(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedFiles, currentFolder]);

  useEffect(() => { fetchStorageStats(); }, [files]);

  function toggleSelect(fileId: string) {
    setSelectedFiles((prev) => {
      const next = new Set(prev);
      next.has(fileId) ? next.delete(fileId) : next.add(fileId);
      return next;
    });
  }

  function selectAll() {
    setSelectedFiles(new Set(currentFiles.map((f) => f.id)));
  }

  function toggleFolderExpand(path: string) {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      next.has(path) ? next.delete(path) : next.add(path);
      return next;
    });
  }

  function FolderTreeNode({ node, depth }: { node: FolderNode; depth: number }) {
    const isExpanded = expandedFolders.has(node.path);
    const isActive = currentFolder === node.path;
    const hasChildren = node.children.length > 0;
    const isDragTarget = dragOverFolder === node.path;
    const isRenaming = renamingFolderPath === node.path;

    async function handleFolderRenameSubmit() {
      const newName = folderRenameValue.trim();
      if (!newName || newName === node.name) { setRenamingFolderPath(null); return; }
      const parentPath = node.path.split("/").slice(0, -1).join("/");
      const newPath = parentPath ? `${parentPath}/${newName}` : newName;
      await fetch("/api/files/folder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: id, oldPath: node.path, newPath }),
      });
      setRenamingFolderPath(null);
      loadFiles();
    }

    function handleFolderDragOver(e: React.DragEvent) {
      if (e.dataTransfer.types.includes("text/plain")) {
        e.preventDefault();
        e.stopPropagation();
        setDragOverFolder(node.path);
      }
    }

    function handleFolderDragLeave() {
      setDragOverFolder((prev) => prev === node.path ? null : prev);
    }

    async function handleFolderDrop(e: React.DragEvent) {
      e.preventDefault();
      e.stopPropagation();
      setDragOverFolder(null);
      const raw = e.dataTransfer.getData("text/plain");
      if (!raw) return;
      const ids = JSON.parse(raw) as string[];
      if (ids.length > 0) await moveFilesToFolder(ids, node.path);
    }

    return (
      <div onContextMenu={(e) => handleContextMenu(e, "folder", node.path)}>
        {isRenaming ? (
          <div className="flex items-center gap-1 px-2 py-1" style={{ paddingLeft: `${depth * 12 + 8}px` }}>
            <input autoFocus value={folderRenameValue} onChange={(e) => setFolderRenameValue(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleFolderRenameSubmit(); if (e.key === "Escape") setRenamingFolderPath(null); }}
              className="flex-1 px-1 py-0.5 text-sm border border-blue-400 rounded outline-none" />
          </div>
        ) : (
          <button
            onClick={() => setCurrentFolder(node.path)}
            onDragOver={handleFolderDragOver}
            onDragLeave={handleFolderDragLeave}
            onDrop={handleFolderDrop}
            className={`w-full flex items-center gap-1.5 px-2 py-1.5 text-sm rounded-lg transition-colors ${
              isDragTarget ? "bg-blue-100 border-2 border-blue-400 border-dashed" :
              isActive ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-600 hover:bg-gray-50"
            }`}
            style={{ paddingLeft: `${depth * 12 + 8}px` }}
          >
            {hasChildren ? (
              <button onClick={(e) => { e.stopPropagation(); toggleFolderExpand(node.path); }}
                className="p-0.5 -ml-1 rounded hover:bg-gray-200">
                {isExpanded
                  ? <ChevronDown className="w-3 h-3 text-gray-400" />
                  : <ChevronRight className="w-3 h-3 text-gray-400" />}
              </button>
            ) : <span className="w-4" />}
            {isActive
              ? <FolderOpen className="w-4 h-4 text-blue-500 flex-shrink-0" />
              : <Folder className="w-4 h-4 text-amber-500 flex-shrink-0" />}
            <span className="flex-1 text-left truncate">{node.name}</span>
            <span className="text-[10px] text-gray-400">{node.fileCount}</span>
          </button>
        )}
        {isExpanded && node.children.map((child) => (
          <FolderTreeNode key={child.path} node={child} depth={depth + 1} />
        ))}
      </div>
    );
  }

  if (loading) return <div className="flex items-center justify-center h-screen text-gray-400">加载中...</div>;
  if (!task) return null;

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Top Bar */}
        <div className="flex items-center justify-between px-5 py-3 bg-white border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center gap-3">
            <button onClick={() => router.push(`/tasks/${id}`)}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-sm font-semibold text-gray-900">{task.title}</h1>
              <div className="flex items-center gap-2 text-[11px] text-gray-400">
                {task.dept && <span>{task.dept.name}</span>}
                {task.category && <span>· {task.category.name}</span>}
                <span>· {files.length} 个文件</span>
                <span>· {storageStats ? formatSize(storageStats.totalSize) : "..."}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg w-44 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={globalSearch ? "全局搜索..." : "当前文件夹搜索..."} />
              <button onClick={() => setGlobalSearch(!globalSearch)}
                className={`absolute right-2 top-1/2 -translate-y-1/2 text-[10px] px-1 rounded ${
                  globalSearch ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-400"
                }`} title="切换全局/当前文件夹搜索">
                <Clock className="w-3 h-3" />
              </button>
            </div>
            {/* File Type Filter */}
            <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5">
              {([
                ["all", "全部"], ["image", "图片"], ["doc", "文档"], ["archive", "压缩包"], ["other", "其他"],
              ] as ["all"|"image"|"doc"|"archive"|"other", string][]).map(([key, label]) => (
                <button key={key} onClick={() => setFileTypeFilter(key)}
                  className={`px-2 py-1 rounded text-[11px] ${
                    fileTypeFilter === key ? "bg-white shadow-sm font-medium text-gray-800" : "text-gray-500 hover:text-gray-700"
                  }`}>
                  {label}
                </button>
              ))}
            </div>
            {/* Sort */}
            <button onClick={() => setSortBy(sortBy === "name" ? "size" : sortBy === "size" ? "date" : "name")}
              className="flex items-center gap-1 text-xs px-2 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50">
              <ArrowUpDown className="w-3 h-3 text-gray-400" />
              {sortBy === "name" ? "名称" : sortBy === "size" ? "大小" : "日期"}
            </button>
            {/* View Toggle */}
            <div className="flex bg-gray-100 rounded-lg p-0.5">
              <button onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-md ${viewMode === "grid" ? "bg-white shadow-sm" : ""}`}>
                <Grid className="w-3.5 h-3.5 text-gray-500" />
              </button>
              <button onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-md ${viewMode === "list" ? "bg-white shadow-sm" : ""}`}>
                <List className="w-3.5 h-3.5 text-gray-500" />
              </button>
            </div>
          </div>
        </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left: Folder Tree */}
        <div className="w-52 bg-white border-r border-gray-200 flex flex-col flex-shrink-0">
          <div className="p-3 border-b border-gray-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500">文件夹</span>
              <button onClick={() => setShowNewFolder(true)} className="p-1 rounded hover:bg-gray-100 text-gray-400" title="新建文件夹">
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>
            {showNewFolder && (
              <div className="flex gap-1 mt-2">
                <input type="text" value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && createFolder()}
                  className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  placeholder="文件夹名" autoFocus />
                <button onClick={createFolder} className="px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700">OK</button>
                <button onClick={() => { setShowNewFolder(false); setNewFolderName(""); }} className="px-1 py-1 text-xs text-gray-400 hover:text-gray-600">×</button>
              </div>
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {folderTree.map((node) => (
              <FolderTreeNode key={node.path} node={node} depth={0} />
            ))}
          </div>
        </div>

        {/* Right: Files Area */}
        <div className="flex-1 flex flex-col overflow-hidden"
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}>

          {/* Breadcrumb + Actions */}
          <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-gray-100 flex-shrink-0">
            <div className="flex items-center gap-1 text-sm">
              <button onClick={() => setCurrentFolder("")}
                className={`hover:text-blue-600 ${currentFolder === "" ? "text-gray-900 font-medium" : "text-gray-500"}`}>
                全部文件
              </button>
              {breadcrumbs.map((crumb, i) => {
                const path = breadcrumbs.slice(0, i + 1).join("/");
                return (
                  <span key={path} className="flex items-center gap-1">
                    <ChevronRight className="w-3 h-3 text-gray-300" />
                    <button onClick={() => setCurrentFolder(path)}
                      className={`hover:text-blue-600 ${i === breadcrumbs.length - 1 ? "text-gray-900 font-medium" : "text-gray-500"}`}>
                      {crumb}
                    </button>
                  </span>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5">
              {selectedFiles.size > 0 && (
                <>
                  <button onClick={batchDownload} className="flex items-center gap-1 px-2 py-1.5 text-xs bg-gray-100 rounded-lg hover:bg-gray-200">
                    <Download className="w-3 h-3" /> 下载 ({selectedFiles.size})
                  </button>
                  <button onClick={zipSelected} className="flex items-center gap-1 px-2 py-1.5 text-xs bg-gray-100 rounded-lg hover:bg-gray-200">
                    <Package className="w-3 h-3" /> 压缩
                  </button>
                  <button onClick={() => setShowBatchRename(true)} className="flex items-center gap-1 px-2 py-1.5 text-xs bg-gray-100 rounded-lg hover:bg-gray-200">
                    <Edit3 className="w-3 h-3" /> 重命名
                  </button>
                  <button onClick={moveToFolder} className="flex items-center gap-1 px-2 py-1.5 text-xs bg-gray-100 rounded-lg hover:bg-gray-200">
                    <Move className="w-3 h-3" /> 移动
                  </button>
                  <button onClick={() => setShowCopyDialog(true)} className="flex items-center gap-1 px-2 py-1.5 text-xs bg-gray-100 rounded-lg hover:bg-gray-200">
                    <Copy className="w-3 h-3" /> 复制
                  </button>
                  <button onClick={batchDelete} className="flex items-center gap-1 px-2 py-1.5 text-xs text-red-600 bg-red-50 rounded-lg hover:bg-red-100">
                    <Trash2 className="w-3 h-3" /> 删除
                  </button>
                  <button onClick={() => setSelectedFiles(new Set())} className="text-xs text-gray-400 px-1">取消</button>
                </>
              )}
              {selectedFiles.size === 0 && filteredFiles.length > 0 && (
                <button onClick={selectAll} className="text-xs text-gray-400 hover:text-gray-600">全选</button>
              )}
              <label className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer">
                <Upload className="w-3 h-3" /> {uploading ? "上传中..." : "上传"}
                <input type="file" multiple onChange={(e) => e.target.files && uploadFilesWithProgress(e.target.files)} className="hidden" />
              </label>
          </div>
        </div>

        {/* Upload Progress Bar */}
        {Object.keys(uploadProgress).length > 0 && (
          <div className="px-4 py-2 bg-blue-50 border-b border-blue-100">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-blue-900">上传进度</span>
              <span className="text-xs text-blue-700">
                {Math.round(Object.values(uploadProgress).reduce((a, b) => a + b, 0) / Object.keys(uploadProgress).length)}%
              </span>
            </div>
            <div className="w-full bg-blue-200 rounded-full h-1.5">
              <div 
                className="bg-blue-600 h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${Math.round(Object.values(uploadProgress).reduce((a, b) => a + b, 0) / Object.keys(uploadProgress).length)}%` }}
              />
            </div>
          </div>
        )}

        {/* File Grid / List */}
        <div className={`flex-1 overflow-y-auto p-4 ${dragOver ? "bg-blue-50/30" : ""}`}>
            {/* Sub-folders */}
            {subFolders.length > 0 && (
              <div className="mb-4">
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
                  {subFolders.map((sf) => {
                    const isDropTarget = dragOverFolder === sf.path;
                    return (
                      <button key={sf.path} onClick={() => setCurrentFolder(sf.path)}
                        onDragOver={(e) => {
                          if (e.dataTransfer.types.includes("text/plain")) {
                            e.preventDefault();
                            setDragOverFolder(sf.path);
                          }
                        }}
                        onDragLeave={() => setDragOverFolder((prev) => prev === sf.path ? null : prev)}
                        onDrop={async (e) => {
                          e.preventDefault();
                          setDragOverFolder(null);
                          const raw = e.dataTransfer.getData("text/plain");
                          if (!raw) return;
                          const ids = JSON.parse(raw) as string[];
                          if (ids.length > 0) await moveFilesToFolder(ids, sf.path);
                        }}
                        className={`flex items-center gap-2 px-3 py-2.5 bg-white border rounded-lg hover:border-blue-300 hover:bg-blue-50/30 transition-colors text-left ${
                          isDropTarget ? "border-blue-400 bg-blue-50 border-2 border-dashed" : "border-gray-200"
                        }`}>
                        <Folder className={`w-5 h-5 flex-shrink-0 ${isDropTarget ? "text-blue-500" : "text-amber-500"}`} />
                        <div className="min-w-0">
                          <p className="text-sm text-gray-800 truncate">{sf.name}</p>
                          <p className="text-[10px] text-gray-400">{sf.fileCount} 文件</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Files */}
            {filteredFiles.length === 0 && subFolders.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-400">
                <Upload className="w-12 h-12 mb-3 text-gray-200" />
                <p className="text-sm">{dragOver ? "松开鼠标上传" : searchQuery || fileTypeFilter !== "all" ? "没有匹配的文件" : "拖拽文件到此处，或点击上方上传按钮"}</p>
              </div>
            ) : filteredFiles.length > 0 ? (
              viewMode === "grid" ? (
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {filteredFiles.map((file) => {
                    const ext = getExt(file.filename);
                    const sel = selectedFiles.has(file.id);
                    const isRenaming = renamingFileId === file.id;
                    return (
                      <div key={file.id}
                        draggable
                        onDragStart={(e) => {
                          const ids = selectedFiles.has(file.id) ? Array.from(selectedFiles) : [file.id];
                          e.dataTransfer.setData("text/plain", JSON.stringify(ids));
                          e.dataTransfer.effectAllowed = "move";
                          setDraggingFiles(new Set(ids));
                        }}
                        onDragEnd={() => setDraggingFiles(new Set())}
                        onContextMenu={(e) => handleContextMenu(e, "file", file)}
                        className={`bg-white border rounded-lg overflow-hidden cursor-pointer transition-all hover:shadow-md ${
                          sel ? "border-blue-400 ring-1 ring-blue-200" : "border-gray-200"
                        } ${draggingFiles.has(file.id) ? "opacity-50" : ""}`}
                        onClick={() => { if (!isRenaming) toggleSelect(file.id); }}
                      >
                        {/* Thumbnail / Icon */}
                        <div className="h-24 bg-gray-50 flex items-center justify-center relative">
                          {isImage(ext) ? (
                            <img src={`/api/files/${file.id}/preview?thumb=1`} alt={file.filename}
                              className="h-full w-full object-cover"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                          ) : (
                            getFileIcon(ext)
                          )}
                          <div className="absolute top-1.5 left-1.5">
                            {sel
                              ? <CheckSquare className="w-4 h-4 text-blue-500" />
                              : <Square className="w-4 h-4 text-gray-300" />}
                          </div>
                          {file.filename.endsWith(".zip") && (
                            <div className="absolute top-1.5 right-1.5">
                              <Package className="w-4 h-4 text-yellow-500" />
                            </div>
                          )}
                          {file.version > 1 && (
                            <div className="absolute bottom-1.5 right-1.5 bg-blue-100 text-blue-700 text-[9px] px-1.5 py-0.5 rounded-full font-medium">
                              v{file.version}
                            </div>
                          )}
                        </div>
                        {/* Info / Rename */}
                        <div className="px-2.5 py-2">
                          {isRenaming ? (
                            <input ref={renamingFileId === file.id ? renameInputRef : null}
                              autoFocus value={renameValue} onChange={(e) => setRenameValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") renameFileInline(file.id);
                                if (e.key === "Escape") setRenamingFileId(null);
                              }}
                              onBlur={() => renameFileInline(file.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-full px-1 py-0.5 text-xs border border-blue-400 rounded outline-none"
                            />
                          ) : (
                            <p className="text-xs text-gray-800 truncate font-medium" title={file.filename}>{file.filename}</p>
                          )}
                          <p className="text-[10px] text-gray-400 mt-0.5">{formatSize(file.size)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                  <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-gray-50 border-b border-gray-100 text-xs text-gray-500 font-medium">
                    <div className="col-span-1"></div>
                    <div className="col-span-5">文件名</div>
                    <div className="col-span-2">大小</div>
                    <div className="col-span-2">版本</div>
                    <div className="col-span-2 text-right">操作</div>
                  </div>
                  {filteredFiles.map((file) => {
                    const ext = getExt(file.filename);
                    const sel = selectedFiles.has(file.id);
                    const isRenaming = renamingFileId === file.id;
                    return (
                      <div key={file.id}
                        draggable
                        onDragStart={(e) => {
                          const ids = selectedFiles.has(file.id) ? Array.from(selectedFiles) : [file.id];
                          e.dataTransfer.setData("text/plain", JSON.stringify(ids));
                          e.dataTransfer.effectAllowed = "move";
                          setDraggingFiles(new Set(ids));
                        }}
                        onDragEnd={() => setDraggingFiles(new Set())}
                        onContextMenu={(e) => handleContextMenu(e, "file", file)}
                        className={`grid grid-cols-12 gap-2 px-4 py-2.5 items-center border-b border-gray-50 transition-colors cursor-pointer ${
                          sel ? "bg-blue-50/50" : "hover:bg-gray-50"
                        } ${draggingFiles.has(file.id) ? "opacity-50" : ""}`}
                        onClick={() => { if (!isRenaming) toggleSelect(file.id); }}
                      >
                        <div className="col-span-1">{sel ? <CheckSquare className="w-4 h-4 text-blue-500" /> : <Square className="w-4 h-4 text-gray-300" />}</div>
                        <div className="col-span-5 flex items-center gap-2 min-w-0">
                          {isImage(ext) ? (
                            <img src={`/api/files/${file.id}/preview?thumb=1`} alt={file.filename}
                              className="w-5 h-5 object-cover rounded"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                          ) : (
                            getFileIcon(ext)
                          )}
                          {isRenaming ? (
                            <input ref={renamingFileId === file.id ? renameInputRef : null}
                              autoFocus value={renameValue} onChange={(e) => setRenameValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") renameFileInline(file.id);
                                if (e.key === "Escape") setRenamingFileId(null);
                              }}
                              onBlur={() => renameFileInline(file.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="flex-1 px-1 py-0.5 text-xs border border-blue-400 rounded outline-none"
                            />
                          ) : (
                            <span className="text-sm text-gray-800 truncate">{file.filename}</span>
                          )}
                        </div>
                        <div className="col-span-2 text-xs text-gray-500">{formatSize(file.size)}</div>
                        <div className="col-span-2 text-xs text-gray-500">v{file.version}</div>
                        <div className="col-span-2 flex items-center justify-end gap-1">
                          <button onClick={(e) => { e.stopPropagation(); previewFileContent(file); }}
                            className="p-1 rounded hover:bg-gray-100 text-gray-400" title="预览">
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <a href={`/api/files/${file.id}`} onClick={(e) => e.stopPropagation()}
                            className="p-1 rounded hover:bg-gray-100 text-gray-400" title="下载">
                            <Download className="w-3.5 h-3.5" />
                          </a>
                          <button onClick={(e) => { e.stopPropagation(); setShowVersions(showVersions === file.id ? null : file.id); }}
                            className="p-1 rounded hover:bg-gray-100 text-gray-400" title="版本">
                            <History className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); setRenamingFileId(file.id); setRenameValue(file.filename); }}
                            className="p-1 rounded hover:bg-gray-100 text-gray-400" title="重命名">
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); deleteFile(file.id); }}
                            className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-600" title="删除">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {/* Version History Inline */}
                        {showVersions === file.id && (
                          <div className="col-span-12 mt-1 mb-1 p-3 bg-gray-50 rounded-lg border border-gray-100">
                            <p className="text-xs font-medium text-gray-500 mb-2">版本历史 (v{file.version})</p>
                            {file.versions.length === 0 ? (
                              <p className="text-xs text-gray-400">暂无历史版本</p>
                            ) : (
                              <div className="space-y-1.5">
                                {file.versions.map((ver) => (
                                  <div key={ver.id} className="flex items-center gap-3 text-xs">
                                    <span className="text-gray-500 w-8">v{ver.version}</span>
                                    <span className="text-gray-400">{formatSize(ver.size)}</span>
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
                    );
                  })}
                </div>
              )
            ) : null}
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => { setPreviewFile(null); setPreviewData(null); }}>
          <div className="bg-white rounded-xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-900 truncate">{previewFile.filename}</h3>
              <div className="flex items-center gap-2">
                <a href={`/api/files/${previewFile.id}`} className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" /> 下载
                </a>
                <button onClick={() => { setPreviewFile(null); setPreviewData(null); }}
                  className="p-1 rounded hover:bg-gray-100 text-gray-400"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-5">
              {previewLoading ? (
                <div className="flex items-center justify-center h-40 text-gray-400">加载中...</div>
              ) : previewData?.type === "image" ? (
                <div className="flex justify-center">
                  <img src={previewData.dataUrl as string} alt={previewFile.filename} className="max-w-full max-h-[70vh] object-contain rounded" />
                </div>
              ) : previewData?.type === "pdf" ? (
                <iframe src={previewData.dataUrl as string} className="w-full h-[70vh] border-0 rounded" />
              ) : previewData?.type === "text" ? (
                <div>
                  {(previewData.truncated as boolean) && <p className="text-xs text-amber-600 mb-2">内容过长，仅显示前 50KB</p>}
                  <pre className="text-xs text-gray-700 bg-gray-50 p-4 rounded-lg overflow-auto max-h-[70vh] whitespace-pre-wrap font-mono">
                    {previewData.content as string}
                  </pre>
                </div>
              ) : (
                <div className="text-center py-10 text-gray-400 text-sm">不支持预览此格式</div>
              )}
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
                <label className="block text-xs text-gray-500 mb-1">模式</label>
                <select value={renameMode} onChange={(e) => setRenameMode(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white">
                  <option value="prefix">添加前缀</option>
                  <option value="suffix">添加后缀</option>
                  <option value="sequence">序号 (001, 002...)</option>
                  <option value="replace">查找替换</option>
                  <option value="template">模板 ({'{n}'}=原名 {'{i}'}=序号 {'{d}'}=日期)</option>
                </select>
              </div>
              {(renameMode === "prefix" || renameMode === "suffix" || renameMode === "template") && (
                <div>
                  <label className="block text-xs text-gray-500 mb-1">
                    {renameMode === "prefix" ? "前缀" : renameMode === "suffix" ? "后缀" : "模板"}
                  </label>
                  <input type="text" value={renamePattern} onChange={(e) => setRenamePattern(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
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
                {renaming ? "执行中..." : "执行"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Context Menu Portal */}
      {showContextMenu && contextTarget && typeof document !== "undefined" && createPortal(
        <div ref={contextMenuRef}
          className="fixed z-50 bg-white rounded-lg shadow-lg border border-gray-200 py-1 text-xs min-w-[140px]"
          style={{ left: contextMenuPos.x, top: contextMenuPos.y }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {contextTarget.type === "file" ? (
            <>
              <button onClick={() => {
                const f = contextTarget.data as TaskFile;
                setRenamingFileId(f.id); setRenameValue(f.filename); setShowContextMenu(false);
              }} className="w-full px-3 py-1.5 text-left hover:bg-gray-50 flex items-center gap-2">
                <Edit3 className="w-3.5 h-3.5" /> 重命名
              </button>
              <button onClick={() => { setShowContextMenu(false); copyFilesToFolder([(contextTarget.data as TaskFile).id], ""); }}
                className="w-full px-3 py-1.5 text-left hover:bg-gray-50 flex items-center gap-2">
                <Copy className="w-3.5 h-3.5" /> 复制...
              </button>
              <button onClick={() => {
                const f = contextTarget.data as TaskFile;
                setShowContextMenu(false); previewFileContent(f);
              }} className="w-full px-3 py-1.5 text-left hover:bg-gray-50 flex items-center gap-2">
                <Eye className="w-3.5 h-3.5" /> 预览
              </button>
              <a href={`/api/files/${(contextTarget.data as TaskFile).id}`}
                className="block px-3 py-1.5 text-left hover:bg-gray-50 flex items-center gap-2 no-underline text-gray-700"
                onClick={() => setShowContextMenu(false)}>
                <Download className="w-3.5 h-3.5" /> 下载
              </a>
              <div className="my-0.5 border-t border-gray-100" />
              <button onClick={() => {
                const f = contextTarget.data as TaskFile;
                setShowContextMenu(false); deleteFile(f.id);
              }} className="w-full px-3 py-1.5 text-left hover:bg-red-50 text-red-600 flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5" /> 删除
              </button>
            </>
          ) : (
            <>
              <button onClick={() => {
                const fp = contextTarget.data as string;
                setRenamingFolderPath(fp);
                setFolderRenameValue(fp.split("/").pop() || "");
                setShowContextMenu(false);
              }} className="w-full px-3 py-1.5 text-left hover:bg-gray-50 flex items-center gap-2">
                <Edit3 className="w-3.5 h-3.5" /> 重命名
              </button>
              <button onClick={async () => {
                const fp = contextTarget.data as string;
                setShowContextMenu(false);
                if (!confirm(`确认删除文件夹"${fp.split("/").pop()}"？（必须为空）`)) return;
                await fetch("/api/files/folder", {
                  method: "DELETE",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ taskId: id, folderPath: fp }),
                });
                if (currentFolder === fp || currentFolder.startsWith(fp + "/")) {
                  setCurrentFolder(fp.split("/").slice(0, -1).join("/"));
                }
                loadFiles();
              }} className="w-full px-3 py-1.5 text-left hover:bg-red-50 text-red-600 flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5" /> 删除
              </button>
            </>
          )}
        </div>,
        document.body
      )}

      {/* Copy Dialog */}
      {showCopyDialog && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setShowCopyDialog(false)}>
          <div className="bg-white rounded-xl w-full max-w-sm p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold text-gray-900 mb-3">选择复制目标文件夹</h3>
            <select value={copyTargetFolder} onChange={(e) => setCopyTargetFolder(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white mb-4">
              <option value="">根目录</option>
              {folderTree.filter(f => f.path !== "").map(f => (
                <option key={f.path} value={f.path}>{f.path}</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowCopyDialog(false)}
                className="px-3.5 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={() => copyFilesToFolder(Array.from(selectedFiles), copyTargetFolder)}
                className="px-3.5 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">确定</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
