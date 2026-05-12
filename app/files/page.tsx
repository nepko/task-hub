"use client";

import { useEffect, useState, useCallback } from "react";
import {
  File, Folder, FolderOpen, Search, Download,
  ChevronRight, ChevronDown, Filter, X,
  Image, FileText, FileSpreadsheet, FileCode, FileArchive,
  Film, Music, HardDrive, ArrowUpDown,
} from "lucide-react";

interface FileEntry {
  name: string;
  type: "file" | "directory";
  path: string;
  size?: number;
  ext?: string;
  children?: FileEntry[];
}

interface TreeItem {
  task: { id: string; title: string; status: string; priority: string; dept: { name: string } | null; category: { name: string } | null };
  entries: FileEntry[];
  fileCount: number;
  size: number;
}

interface Dept { id: string; name: string; }
interface Category { id: string; name: string; }

function formatSize(bytes?: number) {
  if (!bytes || bytes === 0) return "";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function getFileIcon(ext?: string, name?: string) {
  if (!ext) return <File className="w-4 h-4 text-gray-400" />;
  const e = ext.toLowerCase();
  if ([".jpg", ".jpeg", ".png", ".gif", ".svg", ".webp", ".bmp"].includes(e))
    return <Image className="w-4 h-4 text-pink-500" />;
  if ([".pdf"].includes(e))
    return <FileText className="w-4 h-4 text-red-500" />;
  if ([".doc", ".docx", ".odt", ".rtf"].includes(e))
    return <FileText className="w-4 h-4 text-blue-600" />;
  if ([".xls", ".xlsx", ".csv", ".ods"].includes(e))
    return <FileSpreadsheet className="w-4 h-4 text-green-600" />;
  if ([".ppt", ".pptx", ".odp"].includes(e))
    return <FileText className="w-4 h-4 text-orange-500" />;
  if ([".js", ".ts", ".py", ".java", ".cpp", ".html", ".css", ".json", ".xml"].includes(e))
    return <FileCode className="w-4 h-4 text-purple-500" />;
  if ([".zip", ".rar", ".7z", ".tar", ".gz"].includes(e))
    return <FileArchive className="w-4 h-4 text-yellow-600" />;
  if ([".mp4", ".avi", ".mov", ".wmv", ".mkv"].includes(e))
    return <Film className="w-4 h-4 text-indigo-500" />;
  if ([".mp3", ".wav", ".flac", ".aac"].includes(e))
    return <Music className="w-4 h-4 text-teal-500" />;
  return <File className="w-4 h-4 text-gray-400" />;
}

// 展平文件树用于列表视图
function flattenFiles(entries: FileEntry[], taskTitle: string, taskId: string, parentPath = ""): FlatFile[] {
  const result: FlatFile[] = [];
  for (const entry of entries) {
    if (entry.type === "directory" && entry.children) {
      result.push(...flattenFiles(entry.children, taskTitle, taskId, entry.path));
    } else if (entry.type === "file") {
      result.push({
        name: entry.name,
        path: entry.path,
        size: entry.size || 0,
        ext: entry.ext || "",
        taskTitle,
        taskId,
        folderPath: parentPath || entry.path.split("/").slice(0, -1).join("/"),
      });
    }
  }
  return result;
}

interface FlatFile {
  name: string;
  path: string;
  size: number;
  ext: string;
  taskTitle: string;
  taskId: string;
  folderPath: string;
}

export default function FilesPage() {
  const [tree, setTree] = useState<TreeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [fileSearch, setFileSearch] = useState("");
  const [filterDept, setFilterDept] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [depts, setDepts] = useState<Dept[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [viewMode, setViewMode] = useState<"tree" | "list">("tree");
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<"name" | "size">("name");
  const [selectedFile, setSelectedFile] = useState<{ name: string; taskId: string; ext: string } | null>(null);
  const [previewFile, setPreviewFile] = useState<{ id: string; name: string; ext: string; mimeType: string; url: string } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [stats, setStats] = useState({ totalFiles: 0, totalSize: 0 });

  const loadTree = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (fileSearch) params.set("fileSearch", fileSearch);
      if (filterDept) params.set("deptId", filterDept);
      if (filterCategory) params.set("categoryId", filterCategory);
      if (sortBy) params.set("sortBy", sortBy);

      const res = await fetch(`/api/files/tree?${params}`);
      if (!res.ok) throw new Error(`文件树加载失败: ${res.status}`);
      const data = await res.json();
      setTree(data.tree || []);
      setStats({ totalFiles: data.totalFiles || 0, totalSize: data.totalSize || 0 });
    } catch (error) {
      console.warn("文件树加载失败", error);
      setTree([]);
      setStats({ totalFiles: 0, totalSize: 0 });
    } finally {
      setLoading(false);
    }
  }, [search, fileSearch, filterDept, filterCategory, sortBy]);

  useEffect(() => {
    loadTree().catch((error) => console.warn("文件树加载异常", error));
    fetch("/api/config")
      .then((r) => r.ok ? r.json() : Promise.reject(new Error(`配置加载失败: ${r.status}`)))
      .then((d) => {
        setDepts(d.depts || []);
        setCategories(d.categories || []);
      })
      .catch((error) => console.warn("配置加载失败", error));
  }, [loadTree]);

  function toggleTaskExpand(taskId: string) {
    setExpandedTasks((prev) => {
      const next = new Set(prev);
      next.has(taskId) ? next.delete(taskId) : next.add(taskId);
      return next;
    });
  }

  function expandAll() {
    setExpandedTasks(new Set(tree.map((t) => t.task.id)));
    const allFolders = new Set<string>();
    tree.forEach(({ entries }) => {
      collectFolderKeys(entries, "", allFolders);
    });
    setExpandedFolders(allFolders);
  }

  function collapseAll() {
    setExpandedTasks(new Set());
    setExpandedFolders(new Set());
  }

  function collectFolderKeys(entries: FileEntry[], prefix: string, set: Set<string>) {
    for (const e of entries) {
      if (e.type === "directory") {
        const key = prefix ? `${prefix}/${e.name}` : e.name;
        set.add(key);
        if (e.children) collectFolderKeys(e.children, key, set);
      }
    }
  }

  function toggleFolder(key: string) {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  // 获取扁平文件列表用于列表视图
  const flatFiles = tree.flatMap((t) => flattenFiles(t.entries, t.task.title, t.task.id));
  const sortedFlatFiles = [...flatFiles].sort((a, b) =>
    sortBy === "size" ? b.size - a.size : a.name.localeCompare(b.name)
  );

  const statusColor: Record<string, string> = {
    todo: "bg-gray-100 text-gray-600",
    in_progress: "bg-blue-100 text-blue-700",
    done: "bg-green-100 text-green-700",
    archived: "bg-gray-100 text-gray-500",
  };
  const statusLabel: Record<string, string> = {
    todo: "待办", in_progress: "进行中", done: "已完成", archived: "已归档",
  };

  function downloadFile(taskId: string, fileName: string) {
    fetch(`/api/files?taskId=${taskId}`)
      .then((r) => r.json())
      .then((files) => {
        const f = files.find((f: { filename: string }) => f.filename === fileName);
        if (f) window.open(`/api/files/${f.id}`, "_blank");
      });
  }

  async function handleFileSelect(file: { name: string; taskId: string; ext: string }) {
    if (selectedFile?.name === file.name && selectedFile?.taskId === file.taskId) {
      // 取消选择
      setSelectedFile(null);
      setPreviewFile(null);
      setPreviewText(null);
      return;
    }

    setSelectedFile(file);
    setPreviewFile(null);
    setPreviewText(null);
    setLoadingPreview(true);

    try {
      const res = await fetch(`/api/files?taskId=${file.taskId}`);
      const files = await res.json();
      const f = files.find((f: { filename: string }) => f.filename === file.name);

      if (!f) {
        setLoadingPreview(false);
        return;
      }

      const previewUrl = `/api/files/${f.id}?preview=true`;
      const ext = (f.filename.match(/\.[^.]+$/) || [""])[0].toLowerCase();

      setPreviewFile({
        id: f.id,
        name: f.filename,
        ext,
        mimeType: f.mimeType || "application/octet-stream",
        url: previewUrl,
      });

      // 如果是文本文件，获取内容用于预览
      const textTypes = [".txt", ".csv", ".json", ".xml", ".html", ".css", ".js", ".ts", ".md", ".log", ".yml", ".yaml", ".ini", ".conf", ".sh", ".bat", ".ps1"];
      if (textTypes.includes(ext) || f.mimeType?.startsWith("text/")) {
        fetch(previewUrl)
          .then((r) => r.text())
          .then((text) => {
            setPreviewText(text.slice(0, 50000)); // 限制 50KB 文本
            setLoadingPreview(false);
          })
          .catch(() => setLoadingPreview(false));
      } else {
        setLoadingPreview(false);
      }
    } catch {
      setLoadingPreview(false);
    }
  }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0">
        {/* Header with stats */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">文件浏览</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {stats.totalFiles} 个文件 · {formatSize(stats.totalSize)} · {tree.length} 个任务
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={expandAll} className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1">全部展开</button>
            <button onClick={collapseAll} className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1">全部折叠</button>
            <div className="flex bg-gray-100 rounded-lg p-0.5">
              <button onClick={() => setViewMode("tree")}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors ${viewMode === "tree" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                树形
              </button>
              <button onClick={() => setViewMode("list")}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors ${viewMode === "list" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                列表
              </button>
            </div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex items-center gap-2 mb-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input type="text" placeholder="搜索任务名..." value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white" />
          </div>
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input type="text" placeholder="搜索文件名..." value={fileSearch}
              onChange={(e) => setFileSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white" />
            {fileSearch && (
              <button onClick={() => setFileSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2">
                <X className="w-3.5 h-3.5 text-gray-400 hover:text-gray-600" />
              </button>
            )}
          </div>
          <select value={filterDept} onChange={(e) => setFilterDept(e.target.value)}
            className="text-sm px-3 py-2 border border-gray-200 rounded-lg bg-white">
            <option value="">全部部门</option>
            {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}
            className="text-sm px-3 py-2 border border-gray-200 rounded-lg bg-white">
            <option value="">全部类型</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button onClick={() => setSortBy(sortBy === "name" ? "size" : "name")}
            className="flex items-center gap-1 text-xs px-2.5 py-2 border border-gray-200 rounded-lg bg-white hover:bg-gray-50">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
            {sortBy === "name" ? "按名称" : "按大小"}
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64 text-gray-400 text-sm">加载中...</div>
        ) : tree.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-gray-400 text-sm">
            {search || fileSearch ? "没有找到匹配的文件" : "暂无文件。在任务详情页上传文件后，这里会显示文件树。"}
          </div>
        ) : viewMode === "tree" ? (
          /* ===== Tree View ===== */
          <div className="space-y-3">
            {tree.map(({ task, entries, fileCount, size }) => {
              const isTaskExpanded = expandedTasks.has(task.id);
              return (
                <div key={task.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  {/* Task header */}
                  <button onClick={() => toggleTaskExpand(task.id)}
                    className="w-full flex items-center gap-2.5 px-4 py-3 bg-gray-50 border-b border-gray-100 hover:bg-gray-100 transition-colors text-left">
                    {isTaskExpanded ? <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" /> : <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />}
                    <Folder className="w-4 h-4 text-blue-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <a href={`/tasks/${task.id}`} onClick={(e) => e.stopPropagation()}
                        className="text-sm font-medium text-gray-800 hover:text-blue-600 truncate block">
                        {task.title}
                      </a>
                      <div className="flex items-center gap-2 mt-0.5">
                        {task.dept && <span className="text-[11px] text-gray-400">{task.dept.name}</span>}
                        {task.category && <span className="text-[11px] text-gray-400">· {task.category.name}</span>}
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${statusColor[task.status] || ""}`}>
                          {statusLabel[task.status] || task.status}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-gray-400 flex-shrink-0">
                      <span>{fileCount} 文件</span>
                      <span>{formatSize(size)}</span>
                    </div>
                  </button>
                  {/* File tree */}
                  {isTaskExpanded && (
                    <div className="p-2 max-h-96 overflow-y-auto">
                      {entries.map((entry, i) => (
                        <FileTreeEntry key={i} entry={entry} taskId={task.id} depth={0}
                          folderPrefix="" expandedFolders={expandedFolders}
                          toggleFolder={toggleFolder} downloadFile={downloadFile}
                          selectedFile={selectedFile} onSelectFile={handleFileSelect} />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* ===== List View ===== */
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="grid grid-cols-12 gap-2 px-4 py-2.5 bg-gray-50 border-b border-gray-100 text-xs text-gray-500 font-medium">
              <div className="col-span-1"></div>
              <div className="col-span-4">文件名</div>
              <div className="col-span-3">所在任务</div>
              <div className="col-span-2">路径</div>
              <div className="col-span-1 text-right">大小</div>
              <div className="col-span-1 text-right">操作</div>
            </div>
            {sortedFlatFiles.length === 0 ? (
              <div className="px-4 py-10 text-center text-gray-400 text-sm">无匹配文件</div>
            ) : (
              <div className="divide-y divide-gray-50">
                {sortedFlatFiles.map((f, i) => (
                  <div key={`${f.taskId}-${f.path}-${i}`}
                    className={`grid grid-cols-12 gap-2 px-4 py-2 hover:bg-gray-50 transition-colors items-center ${
                      selectedFile?.name === f.name && selectedFile?.taskId === f.taskId ? "bg-blue-50/50" : ""
                    }`}
                    onClick={() => handleFileSelect({ name: f.name, taskId: f.taskId, ext: f.ext })}>
                    <div className="col-span-1 flex justify-center">{getFileIcon(f.ext, f.name)}</div>
                    <div className="col-span-4 min-w-0">
                      <p className="text-sm text-gray-800 truncate">{f.name}</p>
                    </div>
                    <div className="col-span-3 min-w-0">
                      <a href={`/tasks/${f.taskId}`} className="text-xs text-blue-600 hover:text-blue-800 truncate block"
                        onClick={(e) => e.stopPropagation()}>
                        {f.taskTitle}
                      </a>
                    </div>
                    <div className="col-span-2 text-xs text-gray-400 truncate">{f.folderPath || "/"}</div>
                    <div className="col-span-1 text-xs text-gray-400 text-right">{formatSize(f.size)}</div>
                    <div className="col-span-1 flex justify-end">
                      <button onClick={(e) => { e.stopPropagation(); downloadFile(f.taskId, f.name); }}
                        className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-blue-600" title="下载">
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ===== Preview Panel ===== */}
      {previewFile && (
        <div className="w-96 flex-shrink-0">
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden sticky top-4">
            {/* Preview header */}
            <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-100">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-800 truncate">{previewFile.name}</p>
                <p className="text-[11px] text-gray-400 mt-0.5">{previewFile.ext || "未知类型"} · {previewFile.mimeType}</p>
              </div>
              <button onClick={() => { setPreviewFile(null); setPreviewText(null); }}
                className="p-1 rounded hover:bg-gray-200 text-gray-400 hover:text-gray-600 ml-2 flex-shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Preview content */}
            <div className="p-4 max-h-screen overflow-y-auto">
              {loadingPreview ? (
                <div className="flex items-center justify-center h-40 text-gray-400 text-sm">加载预览...</div>
              ) : (
                <PreviewContent file={previewFile} text={previewText} />
              )}
            </div>

            {/* Preview footer */}
            <div className="px-4 py-3 bg-gray-50 border-t border-gray-100 flex justify-end gap-2">
              <button onClick={() => window.open(previewFile.url.replace("?preview=true", ""), "_blank")}
                className="px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                下载
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ===== Preview Content Component ===== */
function PreviewContent({ file, text }: { file: { id: string; name: string; url: string; ext: string; mimeType: string }; text: string | null }) {
  const ext = file.ext.toLowerCase();

  // 图片预览
  if ([".jpg", ".jpeg", ".png", ".gif", ".svg", ".webp", ".bmp"].includes(ext) ||
      file.mimeType?.startsWith("image/")) {
    return (
      <div className="flex items-center justify-center">
        <img src={file.url} alt={file.name || "预览"} className="max-w-full h-auto rounded-lg" />
      </div>
    );
  }

  // PDF 预览
  if (ext === ".pdf" || file.mimeType === "application/pdf") {
    return (
      <iframe src={file.url} className="w-full h-96 rounded-lg border-0" title="PDF 预览" />
    );
  }

  // 视频预览
  if ([".mp4", ".avi", ".mov", ".wmv", ".mkv", ".webm"].includes(ext) ||
      file.mimeType?.startsWith("video/")) {
    return (
      <video src={file.url} controls className="w-full rounded-lg">
        您的浏览器不支持视频播放
      </video>
    );
  }

  // 音频预览
  if ([".mp3", ".wav", ".flac", ".aac", ".ogg"].includes(ext) ||
      file.mimeType?.startsWith("audio/")) {
    return (
      <audio src={file.url} controls className="w-full mt-4">
        您的浏览器不支持音频播放
      </audio>
    );
  }

  // 文本预览
  const textTypes = [".txt", ".csv", ".json", ".xml", ".html", ".css", ".js", ".ts", ".md", ".log", ".yml", ".yaml", ".ini", ".conf", ".sh", ".bat", ".ps1"];
  if (textTypes.includes(ext) || file.mimeType?.startsWith("text/")) {
    if (text === null) {
      return <div className="text-sm text-gray-400">加载中...</div>;
    }
    if (text === "") {
      return <div className="text-sm text-gray-400">文件为空</div>;
    }
    return (
      <pre className="text-xs text-gray-700 whitespace-pre-wrap break-words bg-gray-50 p-3 rounded-lg overflow-auto max-h-96">
        {text}
      </pre>
    );
  }

  // 不支持预览的文件类型
  return (
    <div className="text-center py-8">
      <div className="text-gray-400 mb-2">
        <File className="w-12 h-12 mx-auto" />
      </div>
      <p className="text-sm text-gray-500 mb-1">无法预览此文件类型</p>
      <p className="text-xs text-gray-400">{file.ext || "未知类型"}</p>
    </div>
  );
}

/* ===== File Tree Entry Component ===== */
function FileTreeEntry({
  entry, taskId, depth, folderPrefix, expandedFolders,
  toggleFolder, downloadFile, selectedFile, onSelectFile,
}: {
  entry: FileEntry;
  taskId: string;
  depth: number;
  folderPrefix: string;
  expandedFolders: Set<string>;
  toggleFolder: (key: string) => void;
  downloadFile: (taskId: string, fileName: string) => void;
  selectedFile: { name: string; taskId: string; ext: string } | null;
  onSelectFile: (f: { name: string; taskId: string; ext: string }) => void;
}) {
  if (entry.type === "directory") {
    const folderKey = folderPrefix ? `${folderPrefix}/${entry.name}` : entry.name;
    const isExpanded = expandedFolders.has(folderKey);
    const childCount = entry.children?.filter((c) => c.type === "file").length || 0;

    return (
      <div>
        <button onClick={() => toggleFolder(folderKey)}
          className="flex items-center gap-1.5 w-full px-2 py-1.5 text-sm hover:bg-gray-50 rounded transition-colors"
          style={{ paddingLeft: `${depth * 16 + 8}px` }}>
          {isExpanded
            ? <ChevronDown className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
            : <ChevronRight className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />}
          {isExpanded
            ? <FolderOpen className="w-4 h-4 text-amber-500 flex-shrink-0" />
            : <Folder className="w-4 h-4 text-amber-500 flex-shrink-0" />}
          <span className="text-gray-700 font-medium">{entry.name}</span>
          <span className="text-[11px] text-gray-400 ml-1">({childCount})</span>
        </button>
        {isExpanded && entry.children?.map((child, i) => (
          <FileTreeEntry key={i} entry={child} taskId={taskId} depth={depth + 1}
            folderPrefix={folderKey} expandedFolders={expandedFolders}
            toggleFolder={toggleFolder} downloadFile={downloadFile}
            selectedFile={selectedFile} onSelectFile={onSelectFile} />
        ))}
      </div>
    );
  }

  const isSelected = selectedFile?.name === entry.name && selectedFile?.taskId === taskId;

  return (
    <div
      className={`flex items-center gap-2 group px-2 py-1 rounded cursor-pointer transition-colors ${
        isSelected ? "bg-blue-50" : "hover:bg-gray-50"
      }`}
      style={{ paddingLeft: `${depth * 16 + 8}px` }}
      onClick={() => onSelectFile({ name: entry.name, taskId, ext: entry.ext || "" })}>
      {getFileIcon(entry.ext, entry.name)}
      <span className="flex-1 text-sm text-gray-600 truncate">{entry.name}</span>
      <span className="text-[11px] text-gray-400 flex-shrink-0">{formatSize(entry.size)}</span>
      <button onClick={(e) => { e.stopPropagation(); downloadFile(taskId, entry.name); }}
        className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
        title="下载">
        <Download className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
