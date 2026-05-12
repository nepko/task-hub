import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { mkdir, rm, readdir, stat } from "fs/promises";
import { join } from "path";

// POST /api/files/folder - 创建文件夹
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { taskId, folderPath } = body;

  if (!taskId || !folderPath) {
    return NextResponse.json({ error: "缺少任务ID或路径" }, { status: 400 });
  }

  const uploadRoot = join(process.cwd(), "uploads");
  const fullPath = join(uploadRoot, taskId, folderPath);
  await mkdir(fullPath, { recursive: true });

  return NextResponse.json({ success: true, path: folderPath });
}

// DELETE /api/files/folder - 删除空文件夹
export async function DELETE(request: NextRequest) {
  const body = await request.json();
  const { taskId, folderPath } = body;

  if (!taskId || !folderPath) {
    return NextResponse.json({ error: "缺少任务ID或路径" }, { status: 400 });
  }

  const uploadRoot = join(process.cwd(), "uploads");
  const fullPath = join(uploadRoot, taskId, folderPath);

  // 检查是否为空
  try {
    const items = await readdir(fullPath);
    if (items.length > 0) {
      return NextResponse.json({ error: "文件夹不为空，无法删除" }, { status: 400 });
    }
    await rm(fullPath, { recursive: false });
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: "文件夹不存在" }, { status: 404 });
  }
}

// PUT /api/files/folder - 重命名文件夹
export async function PUT(request: NextRequest) {
  const body = await request.json();
  const { taskId, oldPath, newPath } = body;

  if (!taskId || !oldPath || !newPath) {
    return NextResponse.json({ error: "缺少参数" }, { status: 400 });
  }

  const uploadRoot = join(process.cwd(), "uploads");
  const fullOldPath = join(uploadRoot, taskId, oldPath);
  const fullNewPath = join(uploadRoot, taskId, newPath);

  try {
    await mkdir(fullNewPath, { recursive: true });
    // 移动内容
    const items = await readdir(fullOldPath, { withFileTypes: true });
    for (const item of items) {
      const src = join(fullOldPath, item.name);
      const dest = join(fullNewPath, item.name);
      const { rename: fsRename } = await import("fs/promises");
      await fsRename(src, dest);
    }
    await rm(fullOldPath, { recursive: true });

    // 更新数据库中的路径
    const files = await prisma.taskFile.findMany({
      where: { taskId, folderPath: oldPath },
    });
    for (const file of files) {
      const newFolderPath = file.folderPath.replace(oldPath, newPath);
      const newFilePath = file.path.replace(
        `${taskId}/${oldPath}`,
        `${taskId}/${newPath}`
      );
      await prisma.taskFile.update({
        where: { id: file.id },
        data: { folderPath: newFolderPath, path: newFilePath },
      });
    }

    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: `重命名失败: ${e instanceof Error ? e.message : "未知错误"}` }, { status: 500 });
  }
}
