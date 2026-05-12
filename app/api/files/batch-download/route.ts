import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { readFile } from "fs/promises";
import { join } from "path";
import JSZip from "jszip";

// POST /api/files/batch-download
export async function POST(request: NextRequest) {
  const { fileIds } = await request.json();

  if (!fileIds || fileIds.length === 0) {
    return NextResponse.json({ error: "未选择文件" }, { status: 400 });
  }

  const files = await prisma.taskFile.findMany({
    where: { id: { in: fileIds } },
  });

  const zip = new JSZip();

  for (const file of files) {
    const filePath = join(process.cwd(), "uploads", file.path);
    try {
      const buffer = await readFile(filePath);
      zip.file(file.filename, buffer);
    } catch {
      // 跳过不存在的文件
    }
  }

  const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });

  return new NextResponse(new Uint8Array(zipBuffer), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="files_${Date.now()}.zip"`,
      "Content-Length": zipBuffer.length.toString(),
    },
  });
}
