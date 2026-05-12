import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import * as XLSX from "xlsx";

// GET /api/tasks/export - 导出任务为 Excel
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const status = searchParams.get("status") || undefined;
  const deptId = searchParams.get("deptId") || undefined;
  const categoryId = searchParams.get("categoryId") || undefined;

  const where: Record<string, unknown> = {};
  if (status) where.status = status;
  if (deptId) where.deptId = deptId;
  if (categoryId) where.categoryId = categoryId;

  const tasks = await prisma.task.findMany({
    where,
    include: {
      dept: true,
      category: true,
      tags: { include: { tag: true } },
      subtasks: { orderBy: { order: "asc" } },
      files: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const statusMap: Record<string, string> = {
    todo: "待办", in_progress: "进行中", done: "已完成", archived: "已归档",
  };
  const priorityMap: Record<string, string> = {
    low: "低", medium: "中", high: "高", urgent: "紧急",
  };

  const rows = tasks.map((t, i) => ({
    "序号": i + 1,
    "任务标题": t.title,
    "描述": t.description || "",
    "状态": statusMap[t.status] || t.status,
    "优先级": priorityMap[t.priority] || t.priority,
    "来源部门": t.dept?.name || "",
    "任务类型": t.category?.name || "",
    "标签": t.tags.map(({ tag }) => tag.name).join(", "),
    "截止日期": t.dueDate ? t.dueDate.toISOString().slice(0, 10) : "",
    "子任务": t.subtasks.map((s) => `${s.completed ? "[x]" : "[ ]"} ${s.title}`).join("; "),
    "附件数": t.files.length,
    "创建时间": t.createdAt.toISOString().slice(0, 16).replace("T", " "),
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);

  // 设置列宽
  ws["!cols"] = [
    { wch: 6 },   // 序号
    { wch: 30 },  // 标题
    { wch: 40 },  // 描述
    { wch: 10 },  // 状态
    { wch: 8 },   // 优先级
    { wch: 12 },  // 部门
    { wch: 12 },  // 类型
    { wch: 15 },  // 标签
    { wch: 12 },  // 截止日
    { wch: 40 },  // 子任务
    { wch: 8 },   // 附件数
    { wch: 18 },  // 创建时间
  ];

  XLSX.utils.book_append_sheet(wb, ws, "任务列表");

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  const dateStr = new Date().toISOString().slice(0, 10);
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="tasks_${dateStr}.xlsx"`,
    },
  });
}
