import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// POST /api/config/tags
export async function POST(request: NextRequest) {
  const { name, color } = await request.json();
  if (!name) return NextResponse.json({ error: "名称不能为空" }, { status: 400 });

  const tag = await prisma.tag.create({
    data: { name, color: color || null },
  });
  return NextResponse.json(tag, { status: 201 });
}

// DELETE /api/config/tags?id=xxx
export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "缺少ID" }, { status: 400 });
  await prisma.tag.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
