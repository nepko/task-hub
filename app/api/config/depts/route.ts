import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// POST /api/config/depts
export async function POST(request: NextRequest) {
  const { name } = await request.json();
  if (!name) return NextResponse.json({ error: "名称不能为空" }, { status: 400 });

  const maxOrder = await prisma.deptConfig.aggregate({ _max: { order: true } });
  const dept = await prisma.deptConfig.create({
    data: { name, order: (maxOrder._max.order ?? -1) + 1 },
  });
  return NextResponse.json(dept, { status: 201 });
}

// DELETE /api/config/depts?id=xxx
export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "缺少ID" }, { status: 400 });
  await prisma.deptConfig.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
