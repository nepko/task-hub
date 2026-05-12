import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// GET /api/templates
export async function GET() {
  const templates = await prisma.taskTemplate.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(templates);
}

// POST /api/templates - 保存为模板
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name, description, priority, deptId, categoryId, subtaskTitles, tagIds, fromTaskId } = body;

  let templateData = { name, description, priority, deptId, categoryId, subtaskTitles, tagIds };

  // 从现有任务创建模板
  if (fromTaskId) {
    const task = await prisma.task.findUnique({
      where: { id: fromTaskId },
      include: {
        subtasks: { orderBy: { order: "asc" } },
        tags: { include: { tag: true } },
      },
    });
    if (!task) return NextResponse.json({ error: "任务不存在" }, { status: 404 });

    templateData = {
      name: name || task.title,
      description: task.description,
      priority: task.priority,
      deptId: task.deptId,
      categoryId: task.categoryId,
      subtaskTitles: task.subtasks.map((s) => s.title),
      tagIds: task.tags.map(({ tag }) => tag.id),
    };
  }

  const template = await prisma.taskTemplate.create({
    data: {
      name: templateData.name,
      description: templateData.description || null,
      priority: templateData.priority || "medium",
      deptId: templateData.deptId || null,
      categoryId: templateData.categoryId || null,
      subtasks: JSON.stringify(templateData.subtaskTitles || []),
      tagIds: JSON.stringify(templateData.tagIds || []),
    },
  });

  return NextResponse.json(template, { status: 201 });
}
