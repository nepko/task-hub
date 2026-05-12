import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// GET /api/tasks - 查询任务列表（支持筛选）
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  const page = parseInt(searchParams.get("page") || "1");
  const pageSize = parseInt(searchParams.get("pageSize") || "50");
  const search = searchParams.get("search") || "";
  const status = searchParams.get("status") || undefined;
  const priority = searchParams.get("priority") || undefined;
  const deptId = searchParams.get("deptId") || undefined;
  const categoryId = searchParams.get("categoryId") || undefined;
  const tagId = searchParams.get("tagId") || undefined;
  const sortBy = searchParams.get("sortBy") || "createdAt";
  const sortOrder = searchParams.get("sortOrder") || "desc";

  const where: Record<string, unknown> = {};

  if (search) {
    where.OR = [
      { title: { contains: search } },
      { description: { contains: search } },
    ];
  }
  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (deptId) where.deptId = deptId;
  if (categoryId) where.categoryId = categoryId;
  if (tagId) {
    where.tags = { some: { tagId } };
  }

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      include: {
        dept: true,
        category: true,
        tags: { include: { tag: true } },
        files: true,
        subtasks: true,
        _count: { select: { children: true } },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.task.count({ where }),
  ]);

  return NextResponse.json({
    tasks,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  });
}

// POST /api/tasks - 创建任务
export async function POST(request: NextRequest) {
  const body = await request.json();
  const {
    title,
    description,
    status = "todo",
    priority = "medium",
    dueDate,
    deptId,
    categoryId,
    tagIds = [],
    templateKey,
  } = body;

  if (!title) {
    return NextResponse.json({ error: "标题不能为空" }, { status: 400 });
  }

  const task = await prisma.task.create({
    data: {
      title,
      description,
      status,
      priority,
      dueDate: dueDate ? new Date(dueDate) : null,
      deptId: deptId || null,
      categoryId: categoryId || null,
      tags: tagIds.length > 0
        ? { create: tagIds.map((tagId: string) => ({ tagId })) }
        : undefined,
    },
    include: {
      dept: true,
      category: true,
      tags: { include: { tag: true } },
    },
  });

  // 如果有 templateKey，创建文件夹结构
  if (categoryId && templateKey) {
    const category = await prisma.categoryConfig.findUnique({
      where: { id: categoryId },
    });
    if (category?.template) {
      const template = JSON.parse(category.template);
      const fs = await import("fs/promises");
      const path = await import("path");
      const uploadDir = path.join(process.cwd(), "uploads", task.id);

      for (const [folder, subfolders] of Object.entries(template)) {
        const folderPath = path.join(uploadDir, folder);
        await fs.mkdir(folderPath, { recursive: true });
        if (Array.isArray(subfolders)) {
          for (const sub of subfolders) {
            await fs.mkdir(path.join(folderPath, sub), { recursive: true });
          }
        }
      }
    }
  }

  return NextResponse.json(task, { status: 201 });
}
