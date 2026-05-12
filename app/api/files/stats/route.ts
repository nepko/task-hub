import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// GET /api/files/stats?taskId=xxx
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const taskId = searchParams.get("taskId");

  if (!taskId) {
    return NextResponse.json({ error: "缺少任务ID" }, { status: 400 });
  }

  const files = await prisma.taskFile.findMany({
    where: { taskId },
    select: { size: true, mimeType: true },
  });

  const totalSize = files.reduce((s, f) => s + f.size, 0);
  const byType: Record<string, number> = {};
  for (const f of files) {
    const group = f.mimeType.startsWith("image/") ? "image"
      : f.mimeType.includes("pdf") ? "pdf"
      : f.mimeType.includes("word") || f.mimeType.includes("document") ? "doc"
      : f.mimeType.includes("sheet") || f.mimeType.includes("excel") ? "spreadsheet"
      : f.mimeType.includes("zip") || f.mimeType.includes("compressed") ? "archive"
      : "other";
    byType[group] = (byType[group] || 0) + f.size;
  }

  return NextResponse.json({ totalSize, fileCount: files.length, byType });
}
