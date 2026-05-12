import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { readFile } from "fs/promises";
import { join, extname } from "path";
import sharp from "sharp";

const TEXT_EXTS = [".txt", ".md", ".csv", ".json", ".xml", ".log", ".yml", ".yaml", ".ini", ".cfg", ".env", ".js", ".ts", ".py", ".java", ".cpp", ".h", ".html", ".css", ".sh", ".bat", ".ps1"];
const IMAGE_EXTS = [".jpg", ".jpeg", ".png", ".gif", ".svg", ".webp", ".bmp", ".ico"];
const PREVIEWABLE_EXTS = [...TEXT_EXTS, ...IMAGE_EXTS, ".pdf"];

// GET /api/files/[id]/preview - 获取文件预览内容
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const thumb = searchParams.get("thumb") === "true";

  const file = await prisma.taskFile.findUnique({ where: { id } });
  if (!file) {
    return NextResponse.json({ error: "文件不存在" }, { status: 404 });
  }

  const ext = extname(file.filename).toLowerCase();

  if (!PREVIEWABLE_EXTS.includes(ext)) {
    return NextResponse.json({
      previewable: false,
      ext,
      message: `不支持预览 .${ext || "未知"} 格式`,
    });
  }

  const filePath = join(process.cwd(), "uploads", file.path);

  try {
    if (TEXT_EXTS.includes(ext)) {
      const content = await readFile(filePath, "utf-8");
      return NextResponse.json({
        previewable: true,
        type: "text",
        ext,
        content: content.slice(0, 50000), // 限制 50KB
        truncated: content.length > 50000,
        filename: file.filename,
      });
    }

    if (IMAGE_EXTS.includes(ext)) {
      const buffer = await readFile(filePath);
      
      // 如果请求缩略图，使用 sharp 生成 200x200 的缩略图
      if (thumb) {
        const thumbnailBuffer = await sharp(buffer)
          .resize(200, 200, { fit: "cover" })
          .jpeg({ quality: 80 })
          .toBuffer();
        
        const base64 = thumbnailBuffer.toString("base64");
        return NextResponse.json({
          previewable: true,
          type: "image",
          ext,
          dataUrl: `data:image/jpeg;base64,${base64}`,
          filename: file.filename,
          size: thumbnailBuffer.length,
          isThumbnail: true,
        });
      }
      
      const base64 = buffer.toString("base64");
      const mimeMap: Record<string, string> = {
        ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
        ".png": "image/png", ".gif": "image/gif",
        ".svg": "image/svg+xml", ".webp": "image/webp",
        ".bmp": "image/bmp", ".ico": "image/x-icon",
      };
      return NextResponse.json({
        previewable: true,
        type: "image",
        ext,
        dataUrl: `data:${mimeMap[ext] || "image/png"};base64,${base64}`,
        filename: file.filename,
        size: buffer.length,
      });
    }

    if (ext === ".pdf") {
      const buffer = await readFile(filePath);
      const base64 = buffer.toString("base64");
      return NextResponse.json({
        previewable: true,
        type: "pdf",
        ext,
        dataUrl: `data:application/pdf;base64,${base64}`,
        filename: file.filename,
        size: buffer.length,
      });
    }

    return NextResponse.json({ previewable: false, ext });
  } catch (e) {
    return NextResponse.json({ error: `读取文件失败: ${e instanceof Error ? e.message : "未知错误"}` }, { status: 500 });
  }
}
