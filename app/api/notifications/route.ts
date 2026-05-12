import { NextResponse } from "next/server";
import prisma from "@/lib/db";

// GET /api/notifications - 获取需要通知的任务（逾期 + 今日到期）
export async function GET() {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  const overdue = await prisma.task.findMany({
    where: {
      status: { notIn: ["done", "archived"] },
      dueDate: { lt: new Date(todayStr + "T00:00:00.000Z") },
    },
    include: { dept: true },
    orderBy: { dueDate: "asc" },
    take: 20,
  });

  const todayDue = await prisma.task.findMany({
    where: {
      status: { notIn: ["done", "archived"] },
      dueDate: {
        gte: new Date(todayStr + "T00:00:00.000Z"),
        lt: new Date(todayStr + "T23:59:59.999Z"),
      },
    },
    include: { dept: true },
    orderBy: { dueDate: "asc" },
    take: 20,
  });

  return NextResponse.json({ overdue, todayDue });
}
