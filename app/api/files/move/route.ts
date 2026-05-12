import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { rename, mkdir } from "fs/promises";
import { join } from "path";

// POST /api/files/move - 移动文件到指定文件夹
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { fileIds, targetFolderPath } = body;

  if (!fileIds || fileIds.length === 0) {
    return NextResponse.json({ error: "未选择文件" }, { status: 400 });
  }

  const files = await prisma.taskFile.findMany({
    where: { id: { in: fileIds } },
  });

  const uploadRoot = join(process.cwd(), "uploads");
  const results = [];

  for (const file of files) {
    const oldPath = join(uploadRoot, file.path);
    const newFolderPath = targetFolderPath || "";
    const newDir = join(uploadRoot, file.taskId, newFolderPath);
    await mkdir(newDir, { recursive: true });
    const newPath = join(newDir, file.filename);

    try {
      await rename(oldPath, newPath);
    } catch {
      results.push({ id: file.id, error: "移动失败" });
      continue;
    }

    const relativePath = join(file.taskId, newFolderPath, file.filename).replace(/\\/g, "/");
    await prisma.taskFile.update({
      where: { id: file.id },
      data: {
        path: relativePath,
        folderPath: newFolderPath,
      },
    });

    results.push({ id: file.id, success: true });
  }

  return NextResponse.json({ moved: results.filter((r) => r.success).length, results });
}
