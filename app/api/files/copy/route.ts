import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { copyFile, mkdir } from "fs/promises";
import { join } from "path";

// POST /api/files/copy - 复制文件到目标文件夹
export async function POST(request: NextRequest) {
  const { fileIds, targetFolderPath } = await request.json();

  if (!fileIds || !Array.isArray(fileIds) || fileIds.length === 0) {
    return NextResponse.json({ error: "缺少文件ID" }, { status: 400 });
  }

  const results = [];
  for (const fileId of fileIds) {
    const file = await prisma.taskFile.findUnique({ where: { id: fileId } });
    if (!file) continue;

    const taskId = file.taskId;
    const targetDir = join(process.cwd(), "uploads", taskId, targetFolderPath || "");
    await mkdir(targetDir, { recursive: true });

    // 处理重名：自动加 (1), (2) 等后缀
    const ext = file.filename.includes(".")
      ? file.filename.slice(file.filename.lastIndexOf("."))
      : "";
    const baseName = file.filename.slice(0, file.filename.length - ext.length);
    let newFilename = file.filename;
    let counter = 1;
    while (await prisma.taskFile.findFirst({
      where: { taskId, filename: newFilename, folderPath: targetFolderPath || "" },
    })) {
      newFilename = `${baseName} (${counter})${ext}`;
      counter++;
    }

    const srcPath = join(process.cwd(), "uploads", file.path);
    const destPath = join(targetDir, newFilename);
    await copyFile(srcPath, destPath);

    const relativePath = join(taskId, targetFolderPath || "", newFilename);
    const created = await prisma.taskFile.create({
      data: {
        taskId,
        filename: newFilename,
        originalName: file.originalName,
        path: relativePath,
        folderPath: targetFolderPath || "",
        size: file.size,
        mimeType: file.mimeType,
        version: 1,
      },
    });
    results.push(created);
  }

  return NextResponse.json(results);
}
