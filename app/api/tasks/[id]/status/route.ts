import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// PATCH /api/tasks/[id]/status
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { status } = await request.json();

  const validStatuses = ["todo", "in_progress", "done", "archived"];
  if (!validStatuses.includes(status)) {
    return NextResponse.json({ error: "无效的状态" }, { status: 400 });
  }

  const task = await prisma.task.update({
    where: { id },
    data: { status },
    include: {
      dept: true,
      category: true,
      tags: { include: { tag: true } },
    },
  });

  return NextResponse.json(task);
}
