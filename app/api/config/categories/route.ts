import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// POST /api/config/categories
export async function POST(request: NextRequest) {
  const { name, icon, template } = await request.json();
  if (!name) return NextResponse.json({ error: "名称不能为空" }, { status: 400 });

  const maxOrder = await prisma.categoryConfig.aggregate({ _max: { order: true } });
  const category = await prisma.categoryConfig.create({
    data: {
      name,
      icon: icon || null,
      template: template ? JSON.stringify(template) : null,
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
  return NextResponse.json(category, { status: 201 });
}

// DELETE /api/config/categories?id=xxx
export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "缺少ID" }, { status: 400 });
  await prisma.categoryConfig.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
