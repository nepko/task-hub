import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { writeFile, mkdir, copyFile, readdir } from "fs/promises";
import { join } from "path";

// POST /api/files/upload
export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file") as File;
  const taskId = formData.get("taskId") as string;
  const folderPath = (formData.get("folderPath") as string) || "";

  if (!file || !taskId) {
    return NextResponse.json({ error: "缺少文件或任务ID" }, { status: 400 });
  }

  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) {
    return NextResponse.json({ error: "任务不存在" }, { status: 404 });
  }

  const uploadDir = join(process.cwd(), "uploads", taskId, folderPath);
  const versionsDir = join(process.cwd(), "uploads", taskId, ".versions");
  await mkdir(uploadDir, { recursive: true });
  await mkdir(versionsDir, { recursive: true });

  const filename = file.name;
  const filePath = join(uploadDir, filename);
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  // 检查是否已有同名文件 → 版本管理
  const existing = await prisma.taskFile.findFirst({
    where: { taskId, filename, folderPath },
  });

  if (existing) {
    // 保存旧版本
    const oldVersion = existing.version;
    const versionFilename = `${existing.id}_v${oldVersion}${filename.slice(filename.lastIndexOf("."))}`;
    const versionPath = join(versionsDir, versionFilename);

    try {
      await copyFile(filePath, versionPath);
    } catch {
      // 旧文件可能不存在
    }

    // 记录版本
    await prisma.fileVersion.create({
      data: {
        fileId: existing.id,
        version: oldVersion,
        path: join(taskId, ".versions", versionFilename),
        size: existing.size,
      },
    });

    // 写入新文件
    await writeFile(filePath, buffer);

    // 更新记录
    const updated = await prisma.taskFile.update({
      where: { id: existing.id },
      data: {
        size: buffer.length,
        mimeType: file.type || "application/octet-stream",
        version: oldVersion + 1,
      },
      include: { versions: true },
    });

    return NextResponse.json(updated);
  }

  // 新文件
  await writeFile(filePath, buffer);

  const relativePath = join(taskId, folderPath, filename);
  const taskFile = await prisma.taskFile.create({
    data: {
      taskId,
      filename,
      originalName: filename,
      path: relativePath,
      folderPath,
      size: buffer.length,
      mimeType: file.type || "application/octet-stream",
    },
  });

  return NextResponse.json(taskFile, { status: 201 });
}

// GET /api/files?taskId=xxx
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const taskId = searchParams.get("taskId");

  if (!taskId) {
    return NextResponse.json({ error: "缺少任务ID" }, { status: 400 });
  }

  const files = await prisma.taskFile.findMany({
    where: { taskId },
    include: { versions: { orderBy: { version: "desc" } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(files);
}
