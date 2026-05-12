import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { readdir, stat } from "fs/promises";
import { join, extname } from "path";

// GET /api/files/tree - 获取全局文件树（增强版：支持文件名搜索、返回统计）
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const search = searchParams.get("search") || "";
  const fileSearch = searchParams.get("fileSearch") || "";
  const deptId = searchParams.get("deptId") || "";
  const categoryId = searchParams.get("categoryId") || "";
  const sortBy = searchParams.get("sortBy") || "updatedAt"; // updatedAt | title | fileCount

  const where: Record<string, unknown> = {};
  if (search) where.title = { contains: search };
  if (deptId) where.deptId = deptId;
  if (categoryId) where.categoryId = categoryId;

  const tasks = await prisma.task.findMany({
    where,
    select: {
      id: true,
      title: true,
      status: true,
      priority: true,
      dept: { select: { name: true } },
      category: { select: { name: true } },
    },
    orderBy: sortBy === "title" ? { title: "asc" } : { updatedAt: "desc" },
    take: 100,
  });

  const uploadRoot = join(process.cwd(), "uploads");
  const tree = [];
  let totalFiles = 0;
  let totalSize = 0;

  for (const task of tasks) {
    const taskDir = join(uploadRoot, task.id);
    try {
      const { entries, fileCount, size } = await buildTree(taskDir, "", fileSearch);
      if (entries.length > 0) {
        tree.push({ task, entries, fileCount, size });
        totalFiles += fileCount;
        totalSize += size;
      }
    } catch {
      // 任务没有文件目录
    }
  }

  return NextResponse.json({ tree, totalFiles, totalSize });
}

interface FileEntry {
  name: string;
  type: "file" | "directory";
  path: string;
  size?: number;
  ext?: string;
  children?: FileEntry[];
}

interface TreeResult {
  entries: FileEntry[];
  fileCount: number;
  size: number;
}

async function buildTree(basePath: string, relativePath: string, fileSearch: string): Promise<TreeResult> {
  const fullPath = join(basePath, relativePath);
  const entries: FileEntry[] = [];
  let fileCount = 0;
  let size = 0;

  try {
    const items = await readdir(fullPath);
    for (const item of items) {
      if (item === ".versions") continue;
      const itemPath = join(fullPath, item);
      const itemStat = await stat(itemPath);
      const relPath = relativePath ? `${relativePath}/${item}` : item;

      if (itemStat.isDirectory()) {
        const { entries: children, fileCount: fc, size: s } = await buildTree(basePath, relPath, fileSearch);
        entries.push({ name: item, type: "directory", path: relPath, children });
        fileCount += fc;
        size += s;
      } else {
        // 如果有文件名搜索，跳过不匹配的文件
        if (fileSearch && !item.toLowerCase().includes(fileSearch.toLowerCase())) {
          continue;
        }
        entries.push({ name: item, type: "file", path: relPath, size: itemStat.size, ext: extname(item).toLowerCase() });
        fileCount++;
        size += itemStat.size;
      }
    }
  } catch {
    // 目录不存在
  }

  return { entries, fileCount, size };
}
