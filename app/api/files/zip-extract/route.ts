import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { readFile, writeFile, mkdir } from "fs/promises";
import { join, extname } from "path";
import JSZip from "jszip";

// POST /api/files/zip-extract - 解压 ZIP 文件到任务目录
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { fileId, targetPath } = body;

  if (!fileId) {
    return NextResponse.json({ error: "缺少文件ID" }, { status: 400 });
  }

  const file = await prisma.taskFile.findUnique({ where: { id: fileId } });
  if (!file) {
    return NextResponse.json({ error: "文件不存在" }, { status: 404 });
  }

  const ext = extname(file.filename).toLowerCase();
  if (ext !== ".zip") {
    return NextResponse.json({ error: "仅支持 .zip 文件" }, { status: 400 });
  }

  try {
    const filePath = join(process.cwd(), "uploads", file.path);
    const buffer = await readFile(filePath);
    const zip = await JSZip.loadAsync(buffer);

    const uploadRoot = join(process.cwd(), "uploads");
    const extractDir = join(uploadRoot, file.taskId, targetPath || file.filename.replace(/\.zip$/i, ""));
    await mkdir(extractDir, { recursive: true });

    const extractedFiles: { name: string; path: string; size: number }[] = [];

    for (const [relativePath, zipEntry] of Object.entries(zip.files)) {
      if (zipEntry.dir) {
        await mkdir(join(extractDir, relativePath), { recursive: true });
        continue;
      }

      const content = await zipEntry.async("nodebuffer");
      const fullPath = join(extractDir, relativePath);
      // 确保父目录存在
      const parentDir = fullPath.substring(0, fullPath.lastIndexOf("/"));
      await mkdir(parentDir, { recursive: true });
      await writeFile(fullPath, content);

      // 注册到数据库
      const relPath = join(file.taskId, targetPath || file.filename.replace(/\.zip$/i, ""), relativePath);
      const taskFile = await prisma.taskFile.create({
        data: {
          taskId: file.taskId,
          filename: relativePath.split("/").pop() || relativePath,
          originalName: relativePath,
          path: relPath.replace(/\\/g, "/"),
          folderPath: join(targetPath || file.filename.replace(/\.zip$/i, ""), relativePath.split("/").slice(0, -1).join("/")).replace(/\\/g, "/"),
          size: content.length,
          mimeType: "application/octet-stream",
        },
      });

      extractedFiles.push({
        name: relativePath,
        path: relPath,
        size: content.length,
      });
    }

    return NextResponse.json({
      extracted: extractedFiles.length,
      files: extractedFiles,
    });
  } catch (e) {
    return NextResponse.json({ error: `解压失败: ${e instanceof Error ? e.message : "未知错误"}` }, { status: 500 });
  }
}
