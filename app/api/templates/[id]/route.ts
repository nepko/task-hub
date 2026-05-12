import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// DELETE /api/templates/[id]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.taskTemplate.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
