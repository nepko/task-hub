import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { readFile, unlink, rename, mkdir } from "fs/promises";
import { join } from "path";

// GET /api/files/[id] - 下载/预览文件
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams } = request.nextUrl;
  const preview = searchParams.get("preview") === "true";

  const file = await prisma.taskFile.findUnique({ where: { id } });
  if (!file) {
    return NextResponse.json({ error: "文件不存在" }, { status: 404 });
  }

  const filePath = join(process.cwd(), "uploads", file.path);
  const buffer = await readFile(filePath);

  const headers: Record<string, string> = {
    "Content-Type": file.mimeType,
    "Content-Length": buffer.length.toString(),
    "Cache-Control": "private, max-age=3600",
  };

  if (preview) {
    headers["Content-Disposition"] = `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`;
  } else {
    headers["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`;
  }

  return new NextResponse(buffer, { headers });
}

// PUT /api/files/[id] - 重命名文件
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { filename } = await request.json();

  if (!filename) {
    return NextResponse.json({ error: "文件名不能为空" }, { status: 400 });
  }

  const file = await prisma.taskFile.findUnique({ where: { id } });
  if (!file) {
    return NextResponse.json({ error: "文件不存在" }, { status: 404 });
  }

  const oldPath = join(process.cwd(), "uploads", file.path);
  const newPath = join(process.cwd(), "uploads", file.taskId, file.folderPath, filename);

  // 如果文件名变了，重命名物理文件
  if (file.filename !== filename) {
    await rename(oldPath, newPath);
  }

  const relativePath = join(file.taskId, file.folderPath, filename);
  const updated = await prisma.taskFile.update({
    where: { id },
    data: { filename, path: relativePath },
  });

  return NextResponse.json(updated);
}

// DELETE /api/files/[id]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const file = await prisma.taskFile.findUnique({ where: { id } });
  if (!file) {
    return NextResponse.json({ error: "文件不存在" }, { status: 404 });
  }

  // 删除物理文件
  const filePath = join(process.cwd(), "uploads", file.path);
  try { await unlink(filePath); } catch { /* 文件可能不存在 */ }

  await prisma.taskFile.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
