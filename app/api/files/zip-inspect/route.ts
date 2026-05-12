import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { readFile } from "fs/promises";
import { join, extname } from "path";
import JSZip from "jszip";

// POST /api/files/zip-inspect - 探查 ZIP 内容（不解压）
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { fileId } = body;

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

    const entries: { name: string; size: number; dir: boolean }[] = [];
    let totalSize = 0;

    const promises: Promise<void>[] = [];

    zip.forEach((relativePath, zipEntry) => {
      if (zipEntry.dir) {
        entries.push({ name: relativePath, size: 0, dir: true });
      } else {
        promises.push(
          zipEntry.async("nodebuffer").then((content) => {
            entries.push({ name: relativePath, size: content.length, dir: false });
            totalSize += content.length;
          })
        );
      }
    });

    await Promise.all(promises);

    return NextResponse.json({
      fileName: file.filename,
      entryCount: entries.length,
      totalSize,
      compressionRatio: buffer.length > 0 && totalSize > 0
        ? Math.round((1 - buffer.length / totalSize) * 100)
        : 0,
      compressedSize: buffer.length,
      entries: entries.sort((a, b) => {
        if (a.dir !== b.dir) return a.dir ? -1 : 1;
        return a.name.localeCompare(b.name);
      }),
    });
  } catch (e) {
    return NextResponse.json({ error: `读取 ZIP 失败: ${e instanceof Error ? e.message : "未知错误"}` }, { status: 500 });
  }
}
