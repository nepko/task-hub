import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// GET /api/config - 获取所有配置
export async function GET() {
  const [depts, categories, tags] = await Promise.all([
    prisma.deptConfig.findMany({ orderBy: { order: "asc" } }),
    prisma.categoryConfig.findMany({ orderBy: { order: "asc" } }),
    prisma.tag.findMany({ orderBy: { name: "asc" } }),
  ]);
  return NextResponse.json({ depts, categories, tags });
}
