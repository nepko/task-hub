import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// GET /api/tasks/[id]
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const task = await prisma.task.findUnique({
    where: { id },
    include: {
      dept: true,
      category: true,
      tags: { include: { tag: true } },
      files: { orderBy: { createdAt: "desc" } },
      subtasks: { orderBy: { order: "asc" } },
      children: {
        include: { tags: { include: { tag: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!task) {
    return NextResponse.json({ error: "任务不存在" }, { status: 404 });
  }

  return NextResponse.json(task);
}

// PUT /api/tasks/[id]
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const {
    title,
    description,
    status,
    priority,
    dueDate,
    deptId,
    categoryId,
    tagIds,
    customFields,
  } = body;

  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "任务不存在" }, { status: 404 });
  }

  // 处理标签更新
  const tagUpdate = tagIds
    ? {
        tags: {
          deleteMany: {},
          create: tagIds.map((tagId: string) => ({ tagId })),
        },
      }
    : {};

  const task = await prisma.task.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(status !== undefined && { status }),
      ...(priority !== undefined && { priority }),
      ...(dueDate !== undefined && {
        dueDate: dueDate ? new Date(dueDate) : null,
      }),
      ...(deptId !== undefined && { deptId: deptId || null }),
      ...(categoryId !== undefined && { categoryId: categoryId || null }),
      ...(customFields !== undefined && {
        customFields: JSON.stringify(customFields),
      }),
      ...tagUpdate,
    },
    include: {
      dept: true,
      category: true,
      tags: { include: { tag: true } },
      files: true,
      subtasks: true,
    },
  });

  return NextResponse.json(task);
}

// DELETE /api/tasks/[id]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "任务不存在" }, { status: 404 });
  }

  await prisma.task.delete({ where: { id } });

  // 清理文件目录
  const fs = await import("fs/promises");
  const path = await import("path");
  const uploadDir = path.join(process.cwd(), "uploads", id);
  try {
    await fs.rm(uploadDir, { recursive: true, force: true });
  } catch {
    // 目录可能不存在
  }

  return NextResponse.json({ success: true });
}
