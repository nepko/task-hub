import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// PATCH /api/tasks/[id]/subtasks/[subtaskId]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; subtaskId: string }> }
) {
  const { subtaskId } = await params;
  const body = await request.json();

  const subtask = await prisma.subtask.update({
    where: { id: subtaskId },
    data: {
      ...(body.title !== undefined && { title: body.title }),
      ...(body.completed !== undefined && { completed: body.completed }),
      ...(body.order !== undefined && { order: body.order }),
    },
  });

  return NextResponse.json(subtask);
}

// DELETE /api/tasks/[id]/subtasks/[subtaskId]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; subtaskId: string }> }
) {
  const { subtaskId } = await params;

  await prisma.subtask.delete({ where: { id: subtaskId } });

  return NextResponse.json({ success: true });
}
