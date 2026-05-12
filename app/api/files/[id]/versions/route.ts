import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { readFile, copyFile } from "fs/promises";
import { join } from "path";

// POST /api/files/[id]/versions - 回滚到指定版本
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { version } = await request.json();

  const file = await prisma.taskFile.findUnique({
    where: { id },
    include: { versions: true },
  });

  if (!file) {
    return NextResponse.json({ error: "文件不存在" }, { status: 404 });
  }

  const targetVersion = file.versions.find((v) => v.version === version);
  if (!targetVersion) {
    return NextResponse.json({ error: "版本不存在" }, { status: 404 });
  }

  const uploadRoot = join(process.cwd(), "uploads");
  const currentPath = join(uploadRoot, file.path);
  const versionPath = join(uploadRoot, targetVersion.path);

  // 把当前文件保存为新版本
  const versionsDir = join(uploadRoot, file.taskId, ".versions");
  const backupFilename = `${file.id}_v${file.version}${file.filename.slice(file.filename.lastIndexOf("."))}`;
  const backupPath = join(versionsDir, backupFilename);
  await copyFile(currentPath, backupPath);

  await prisma.fileVersion.create({
    data: {
      fileId: file.id,
      version: file.version,
      path: join(file.taskId, ".versions", backupFilename),
      size: file.size,
      comment: "回滚前自动备份",
    },
  });

  // 恢复旧版本到当前位置
  await copyFile(versionPath, currentPath);

  const restoredSize = (await readFile(versionPath)).length;
  const updated = await prisma.taskFile.update({
    where: { id },
    data: {
      size: restoredSize,
      version: file.version + 1,
    },
    include: { versions: { orderBy: { version: "desc" } } },
  });

  return NextResponse.json(updated);
}
