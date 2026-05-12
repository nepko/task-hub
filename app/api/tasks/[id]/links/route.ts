import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// GET /api/tasks/[id]/links - 获取关联任务
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const links = await prisma.taskLink.findMany({
    where: { OR: [{ taskAId: id }, { taskBId: id }] },
    include: {
      taskA: { select: { id: true, title: true, status: true, priority: true } },
      taskB: { select: { id: true, title: true, status: true, priority: true } },
    },
  });

  const linkedTasks = links.map((l) =>
    l.taskAId === id ? l.taskB : l.taskA
  );

  return NextResponse.json(linkedTasks);
}

// POST /api/tasks/[id]/links - 添加关联
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { targetId } = await request.json();

  if (!targetId || id === targetId) {
    return NextResponse.json({ error: "无效的目标任务" }, { status: 400 });
  }

  // 确保双向唯一（taskAId < taskBId 排序）
  const [a, b] = id < targetId ? [id, targetId] : [targetId, id];

  const existing = await prisma.taskLink.findUnique({
    where: { taskAId_taskBId: { taskAId: a, taskBId: b } },
  });
  if (existing) {
    return NextResponse.json({ error: "已存在关联" }, { status: 400 });
  }

  const link = await prisma.taskLink.create({
    data: { taskAId: a, taskBId: b },
  });

  return NextResponse.json(link, { status: 201 });
}

// DELETE /api/tasks/[id]/links - 删除关联
export async function DELETE(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const id = searchParams.get("id") || "";
  const targetId = searchParams.get("targetId") || "";

  if (!id || !targetId) return NextResponse.json({ error: "缺少参数" }, { status: 400 });

  const [a, b] = id < targetId ? [id, targetId] : [targetId, id];

  await prisma.taskLink.deleteMany({
    where: { taskAId: a, taskBId: b },
  });

  return NextResponse.json({ success: true });
}
