import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { rename, mkdir } from "fs/promises";
import { join, extname } from "path";

// POST /api/files/batch-rename
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { fileIds, mode, prefix, suffix, pattern, replacement, startNumber } = body;

  if (!fileIds || fileIds.length === 0) {
    return NextResponse.json({ error: "未选择文件" }, { status: 400 });
  }

  const files = await prisma.taskFile.findMany({
    where: { id: { in: fileIds } },
  });

  const results = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const ext = extname(file.filename);
    const nameWithoutExt = file.filename.slice(0, -ext.length);
    let newFilename = file.filename;

    switch (mode) {
      case "prefix":
        newFilename = `${prefix || ""}${file.filename}`;
        break;
      case "suffix":
        newFilename = `${nameWithoutExt}${suffix || ""}${ext}`;
        break;
      case "sequence":
        const num = (startNumber || 1) + i;
        newFilename = `${String(num).padStart(3, "0")}${ext}`;
        break;
      case "replace":
        if (pattern) {
          newFilename = file.filename.replace(new RegExp(pattern, "g"), replacement || "");
        }
        break;
      case "template":
        // 模板: {n}=原名, {i}=序号, {d}=日期
        const now = new Date();
        const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
        newFilename = (pattern || "{n}")
          .replace("{n}", nameWithoutExt)
          .replace("{i}", String(i + 1).padStart(3, "0"))
          .replace("{d}", dateStr)
          + ext;
        break;
      default:
        return NextResponse.json({ error: "未知重命名模式" }, { status: 400 });
    }

    // 执行物理文件重命名
    const oldPath = join(process.cwd(), "uploads", file.path);
    const newPath = join(process.cwd(), "uploads", file.taskId, file.folderPath, newFilename);
    await rename(oldPath, newPath);

    // 更新数据库
    const relativePath = join(file.taskId, file.folderPath, newFilename);
    await prisma.taskFile.update({
      where: { id: file.id },
      data: { filename: newFilename, path: relativePath },
    });

    results.push({ id: file.id, oldName: file.filename, newName: newFilename });
  }

  return NextResponse.json({ renamed: results });
}
