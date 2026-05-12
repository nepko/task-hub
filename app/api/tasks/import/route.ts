import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import * as XLSX from "xlsx";

// POST /api/tasks/import - 从 Excel 导入任务
export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file") as File;

  if (!file) {
    return NextResponse.json({ error: "缺少文件" }, { status: 400 });
  }

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws);

  const priorityMap: Record<string, string> = {
    "低": "low", "中": "medium", "高": "high", "紧急": "urgent",
    "low": "low", "medium": "medium", "high": "high", "urgent": "urgent",
  };
  const statusMap: Record<string, string> = {
    "待办": "todo", "进行中": "in_progress", "已完成": "done", "已归档": "archived",
    "todo": "todo", "in_progress": "in_progress", "done": "done", "archived": "archived",
  };

  // 预加载部门和类型
  const [depts, categories, tags] = await Promise.all([
    prisma.deptConfig.findMany(),
    prisma.categoryConfig.findMany(),
    prisma.tag.findMany(),
  ]);
  const deptMap = new Map(depts.map((d) => [d.name, d.id]));
  const catMap = new Map(categories.map((c) => [c.name, c.id]));
  const tagMap = new Map(tags.map((t) => [t.name, t.id]));

  let imported = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const row of rows) {
    const title = row["任务标题"] || row["标题"] || row["title"];
    if (!title) {
      skipped++;
      continue;
    }

    // 查找或创建部门
    let deptId: string | null = null;
    const deptName = row["来源部门"] || row["部门"];
    if (deptName) {
      if (deptMap.has(deptName)) {
        deptId = deptMap.get(deptName)!;
      } else {
        const newDept = await prisma.deptConfig.create({
          data: { name: deptName, order: depts.length },
        });
        deptId = newDept.id;
        deptMap.set(deptName, newDept.id);
      }
    }

    // 查找或创建类型
    let categoryId: string | null = null;
    const catName = row["任务类型"] || row["类型"];
    if (catName) {
      if (catMap.has(catName)) {
        categoryId = catMap.get(catName)!;
      } else {
        const newCat = await prisma.categoryConfig.create({
          data: { name: catName, order: categories.length },
        });
        categoryId = newCat.id;
        catMap.set(catName, newCat.id);
      }
    }

    // 标签
    const tagNames = (row["标签"] || "").split(",").map((s) => s.trim()).filter(Boolean);
    const tagIds: string[] = [];
    for (const tn of tagNames) {
      if (tagMap.has(tn)) {
        tagIds.push(tagMap.get(tn)!);
      }
    }

    try {
      const task = await prisma.task.create({
        data: {
          title,
          description: row["描述"] || row["description"] || null,
          status: statusMap[row["状态"]] || "todo",
          priority: priorityMap[row["优先级"]] || "medium",
          dueDate: row["截止日期"] ? new Date(row["截止日期"]) : null,
          deptId,
          categoryId,
          tags: tagIds.length > 0
            ? { create: tagIds.map((tagId) => ({ tagId })) }
            : undefined,
        },
      });

      // 导入子任务
      const subtaskStr = row["子任务"];
      if (subtaskStr) {
        const subtaskTitles = subtaskStr.split(";").map((s) => s.trim()).filter(Boolean);
        for (let i = 0; i < subtaskTitles.length; i++) {
          let stTitle = subtaskTitles[i];
          const completed = stTitle.startsWith("[x]");
          stTitle = stTitle.replace(/^\[[ x]\]\s*/, "");
          await prisma.subtask.create({
            data: { title: stTitle, taskId: task.id, order: i, completed },
          });
        }
      }

      imported++;
    } catch (e) {
      errors.push(`"${title}": ${e instanceof Error ? e.message : "未知错误"}`);
    }
  }

  return NextResponse.json({ imported, skipped, errors });
}

// GET /api/tasks/import/template - 下载导入模板
export async function GET() {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ["任务标题", "描述", "状态", "优先级", "来源部门", "任务类型", "标签", "截止日期", "子任务"],
    ["示例：月度数据报送", "按要求报送5月份经营数据", "待办", "高", "中心本部", "数据报送", "加急,需汇报", "2026-05-15", "[ ] 汇总数据; [ ] 核对准确性; [ ] 填写模板"],
  ]);
  ws["!cols"] = [
    { wch: 25 }, { wch: 35 }, { wch: 10 }, { wch: 8 },
    { wch: 12 }, { wch: 12 }, { wch: 15 }, { wch: 12 }, { wch: 40 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, "导入模板");
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="task_import_template.xlsx"',
    },
  });
}
