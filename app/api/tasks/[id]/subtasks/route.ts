import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// POST /api/tasks/[id]/subtasks
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { title } = await request.json();

  if (!title) {
    return NextResponse.json({ error: "标题不能为空" }, { status: 400 });
  }

  const maxOrder = await prisma.subtask.aggregate({
    where: { taskId: id },
    _max: { order: true },
  });

  const subtask = await prisma.subtask.create({
    data: {
      title,
      taskId: id,
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });

  return NextResponse.json(subtask, { status: 201 });
}
