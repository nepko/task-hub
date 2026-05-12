import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { readFile, writeFile, mkdir } from "fs/promises";
import { join } from "path";
import JSZip from "jszip";

// POST /api/files/zip-create - 选中文件打包为 ZIP
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { fileIds, zipName } = body;

  if (!fileIds || fileIds.length === 0) {
    return NextResponse.json({ error: "未选择文件" }, { status: 400 });
  }

  const files = await prisma.taskFile.findMany({
    where: { id: { in: fileIds } },
  });

  if (files.length === 0) {
    return NextResponse.json({ error: "文件不存在" }, { status: 404 });
  }

  const zip = new JSZip();
  const uploadRoot = join(process.cwd(), "uploads");

  // 按任务分组，保留文件夹结构
  for (const file of files) {
    const filePath = join(uploadRoot, file.path);
    try {
      const buffer = await readFile(filePath);
      // 保留 folderPath 结构
      const zipPath = file.folderPath
        ? `${file.folderPath}/${file.filename}`
        : file.filename;
      zip.file(zipPath, buffer);
    } catch {
      // 跳过不存在的文件
    }
  }

  const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });

  // 保存到第一个文件所在任务的目录
  const firstFile = files[0];
  const zipDir = join(uploadRoot, firstFile.taskId);
  await mkdir(zipDir, { recursive: true });

  const finalZipName = zipName || `files_${Date.now()}.zip`;
  const zipPath = join(zipDir, finalZipName);
  await writeFile(zipPath, zipBuffer);

  // 注册到数据库
  const relativePath = join(firstFile.taskId, finalZipName);
  const taskFile = await prisma.taskFile.create({
    data: {
      taskId: firstFile.taskId,
      filename: finalZipName,
      originalName: finalZipName,
      path: relativePath,
      folderPath: "",
      size: zipBuffer.length,
      mimeType: "application/zip",
    },
  });

  return NextResponse.json(taskFile, { status: 201 });
}
